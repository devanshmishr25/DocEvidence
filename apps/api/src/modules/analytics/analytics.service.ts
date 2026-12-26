import { prisma } from '../../database/prisma';

export class AnalyticsService {
  async getOverview(organizationId: string) {
    const [
      statusGroups,
      typeGroups,
      jobStats,
      recentDocuments,
      recentActivity,
      dailyDocs,
    ] = await Promise.all([
      prisma.document.groupBy({
        by: ['status'],
        where: { organizationId, deletedAt: null },
        _count: { _all: true },
      }),
      prisma.document.groupBy({
        by: ['documentType'],
        where: { organizationId, deletedAt: null },
        _count: { _all: true },
      }),
      prisma.processingJob.aggregate({
        where: { organizationId, durationMs: { not: null } },
        _avg: { durationMs: true },
        _count: { _all: true },
      }),
      prisma.document.findMany({
        where: { organizationId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          title: true,
          documentType: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.auditLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          actor: { select: { id: true, fullName: true } },
        },
      }),
      prisma.document.findMany({
        where: {
          organizationId,
          deletedAt: null,
          createdAt: { gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
        },
        select: { createdAt: true, status: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {
      UPLOADED: 0,
      PROCESSING: 0,
      REVIEW_REQUIRED: 0,
      COMPLETED: 0,
      APPROVED: 0,
      REJECTED: 0,
      FAILED: 0,
    };

    let totalDocuments = 0;
    for (const row of statusGroups) {
      statusCounts[row.status] = row._count._all;
      totalDocuments += row._count._all;
    }

    const failedJobsCount = await prisma.processingJob.count({
      where: { organizationId, status: 'FAILED' },
    });

    const dailyMap = new Map<string, number>();
    for (const d of dailyDocs) {
      const day = d.createdAt.toISOString().slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
    }

    const documentsOverTime = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    return {
      summary: {
        totalDocuments,
        processedDocuments:
          (statusCounts.COMPLETED ?? 0) + (statusCounts.APPROVED ?? 0),
        pendingDocuments:
          (statusCounts.UPLOADED ?? 0) + (statusCounts.PROCESSING ?? 0),
        awaitingReview: statusCounts.REVIEW_REQUIRED ?? 0,
        approvedDocuments: statusCounts.APPROVED ?? 0,
        rejectedDocuments: statusCounts.REJECTED ?? 0,
        failedDocuments: statusCounts.FAILED ?? 0,
        failedJobs: failedJobsCount,
        averageProcessingMs: jobStats._avg.durationMs
          ? Math.round(jobStats._avg.durationMs)
          : null,
      },
      statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count,
      })),
      documentsByType: typeGroups.map((g) => ({
        documentType: g.documentType,
        count: g._count._all,
      })),
      documentsOverTime,
      recentDocuments,
      recentActivity,
    };
  }
}
