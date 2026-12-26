import { OrganizationRole, type Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma';

export class OrganizationsRepository {
  async findUserOrganizations(userId: string) {
    return prisma.membership.findMany({
      where: { userId },
      include: {
        organization: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findByIdForUser(organizationId: string, userId: string) {
    return prisma.membership.findUnique({
      where: {
        organizationId_userId: { organizationId, userId },
      },
      include: {
        organization: true,
      },
    });
  }

  async findBySlug(slug: string) {
    return prisma.organization.findUnique({ where: { slug } });
  }

  async createWithOwner(params: { name: string; slug: string; ownerUserId: string }) {
    return prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: params.name,
          slug: params.slug,
          settings: {
            autoProcessOnUpload: true,
            requireReviewOnLowConfidence: true,
            notifyOnJobFailure: true,
            notifyOnReviewRequired: true,
            defaultCurrency: 'INR',
          },
        },
      });
      await tx.membership.create({
        data: {
          organizationId: org.id,
          userId: params.ownerUserId,
          role: OrganizationRole.OWNER,
        },
      });
      return org;
    });
  }

  async update(organizationId: string, data: { name?: string; settings?: Prisma.InputJsonValue }) {
    return prisma.organization.update({
      where: { id: organizationId },
      data,
    });
  }
}
