import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileSearch,
  FileText,
  Hourglass,
  UploadCloud,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { analyticsApi } from '../../services/api';

const AUDIT_LABELS: Record<string, string> = {
  'auth.login_success': 'Signed in to workspace',
  'auth.register': 'Registered workspace account',
  'auth.logout': 'Signed out of session',
  'document.uploaded': 'Uploaded a new document',
  'document.deleted': 'Deleted a document',
  'processing_job.created': 'Started invoice extraction',
  'processing_job.completed': 'Completed invoice extraction',
  'processing_job.failed': 'Invoice extraction failed',
  'processing_job.retried': 'Retried failed job',
  'extraction.updated': 'Edited extracted invoice fields',
  'review.approved': 'Approved invoice for export',
  'review.rejected': 'Rejected invoice extraction',
  'api_key.created': 'Created an API key',
  'api_key.revoked': 'Revoked an API key',
  'webhook.created': 'Added a webhook endpoint',
  'webhook.updated': 'Updated a webhook endpoint',
  'organization.created': 'Created organization workspace',
};

const PIPELINE_STATUS_LABELS: Record<string, string> = {
  UPLOADED: 'Uploaded',
  QUEUED: 'In Queue',
  PROCESSING: 'Reading Invoice',
  OCR_COMPLETED: 'Text Read',
  EXTRACTION_COMPLETED: 'Fields Extracted',
  VALIDATION_PENDING: 'Checking Totals',
  REVIEW_REQUIRED: 'Needs Review',
  COMPLETED: 'Completed',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  FAILED: 'Failed',
};

function formatAuditAction(action: string): string {
  if (AUDIT_LABELS[action]) return AUDIT_LABELS[action];
  return action
    .replace(/[._]/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return 'No completed runs yet';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s per invoice`;
}

export function OverviewPage() {
  const { activeOrganizationId } = useAuth();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['analytics', 'overview', activeOrganizationId],
    queryFn: () => analyticsApi.overview(),
    enabled: Boolean(activeOrganizationId),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="p-6 text-sm text-rose-700">
        Could not load your workspace overview: {error instanceof Error ? error.message : 'Unknown error'}
      </Card>
    );
  }

  const s = data?.summary;
  const totalDocuments = s?.totalDocuments ?? 0;
  const processedDocuments = s?.processedDocuments ?? 0;
  const pendingDocuments = s?.pendingDocuments ?? 0;
  const awaitingReview = s?.awaitingReview ?? 0;
  const failedJobs = s?.failedJobs ?? 0;

  const statCards = [
    {
      label: 'Total Files',
      hint: 'View all uploads',
      to: '/app/documents',
      value: totalDocuments,
      icon: FileText,
      tone: 'text-[#2563EB] bg-[#EFF6FF]',
    },
    {
      label: 'Needs Review',
      hint: awaitingReview > 0 ? 'Click to review now' : 'Nothing waiting',
      to: '/app/reviews',
      value: awaitingReview,
      icon: Clock,
      tone: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'In Progress',
      hint: 'Watch live runs',
      to: '/app/jobs',
      value: pendingDocuments,
      icon: Hourglass,
      tone: 'text-[#2563EB] bg-[#EFF6FF]',
    },
    {
      label: 'Approved & Ready',
      hint: 'Open saved data',
      to: '/app/extractions',
      value: processedDocuments,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Failed Runs',
      hint: failedJobs > 0 ? 'Inspect & retry' : 'All healthy',
      to: '/app/jobs',
      value: failedJobs,
      icon: AlertTriangle,
      tone: 'text-rose-700 bg-rose-50',
    },
  ];

  // Pick one clear recommended action based on actual workspace state
  const nextAction =
    awaitingReview > 0
      ? {
          tone: 'border-amber-200 bg-amber-50/70',
          badge: 'Action Needed',
          badgeTone: 'bg-amber-100 text-amber-900',
          title: `${awaitingReview} invoice${awaitingReview === 1 ? ' is' : 's are'} waiting for your review`,
          description:
            'Check extracted totals side-by-side with the original bill and click Approve when everything matches.',
          ctaLabel: 'Review Now',
          ctaTo: '/app/reviews',
        }
      : failedJobs > 0
        ? {
            tone: 'border-rose-200 bg-rose-50/70',
            badge: 'Needs Attention',
            badgeTone: 'bg-rose-100 text-rose-900',
            title: `${failedJobs} file${failedJobs === 1 ? '' : 's'} stopped during processing`,
            description:
              'Open Live Progress to see why the file stopped and retry it in one click.',
            ctaLabel: 'View Failed Runs',
            ctaTo: '/app/jobs',
          }
        : pendingDocuments > 0
          ? {
              tone: 'border-blue-200 bg-[#EFF6FF]',
              badge: 'Running Now',
              badgeTone: 'bg-white text-[#0B0F19] border border-[#E5E7EB]',
              title: `${pendingDocuments} invoice${pendingDocuments === 1 ? ' is' : 's are'} being read right now`,
              description:
                'Fields, line items, and tax totals are extracted automatically. Results appear here shortly.',
              ctaLabel: 'Watch Live Progress',
              ctaTo: '/app/jobs',
            }
          : totalDocuments === 0
            ? {
                tone: 'border-[#E5E7EB] bg-white',
                badge: 'Start Here',
                badgeTone: 'bg-[#EFF6FF] text-[#0B0F19]',
                title: 'Upload your first invoice to get started',
                description:
                  'Drop any PDF, PNG, or JPG vendor bill. We read the totals, check math rules, and prepare clean CSV or JSON exports.',
                ctaLabel: 'Upload First Invoice',
                ctaTo: '/app/documents',
              }
            : {
                tone: 'border-emerald-200 bg-emerald-50/60',
                badge: 'All Caught Up',
                badgeTone: 'bg-emerald-100 text-emerald-900',
                title: 'All uploaded invoices are verified and ready',
                description:
                  'Upload another vendor bill or export your approved invoice records as CSV or JSON.',
                ctaLabel: 'View Saved Invoices',
                ctaTo: '/app/extractions',
              };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0B0F19]">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Upload vendor bills, confirm extracted totals, and export clean records in three simple steps.
          </p>
        </div>
        <Link to="/app/documents">
          <Button>
            <UploadCloud className="h-4 w-4" /> Upload Invoice
          </Button>
        </Link>
      </div>

      {/* Clear Recommended Next Step Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border p-5 ${nextAction.tone}`}
      >
        <div className="max-w-2xl">
          <span
            className={`inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${nextAction.badgeTone}`}
          >
            {nextAction.badge}
          </span>
          <h2 className="mt-2 text-base font-semibold text-[#0B0F19]">{nextAction.title}</h2>
          <p className="mt-1 text-sm text-[#475569]">{nextAction.description}</p>
        </div>
        <Link to={nextAction.ctaTo}>
          <Button variant="dark">
            {nextAction.ctaLabel} <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Clickable Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => (
          <Link key={card.label} to={card.to} className="group block">
            <Card className="h-full p-5 transition-colors group-hover:border-[#0B0F19]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#475569]">{card.label}</span>
                <span className={`p-1.5 ${card.tone}`}>
                  <card.icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#0B0F19]">{card.value}</p>
              <p className="mt-1 text-[11px] text-[#64748B] group-hover:text-[#0B0F19]">
                {card.hint} &rarr;
              </p>
            </Card>
          </Link>
        ))}
      </div>

      {/* Simple 3-Step Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link
          to="/app/documents"
          className="flex items-start gap-3.5 border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#0B0F19]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#EFF6FF] text-[#2563EB]">
            <UploadCloud className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0B0F19]">1. Upload a Bill</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Add PDF, PNG, or JPG invoices to start automatic reading.
            </p>
          </div>
        </Link>

        <Link
          to="/app/reviews"
          className="flex items-start gap-3.5 border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#0B0F19]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-amber-50 text-amber-700">
            <CheckSquare className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0B0F19]">2. Review &amp; Confirm</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Compare extracted fields side-by-side with the original document.
            </p>
          </div>
        </Link>

        <Link
          to="/app/extractions"
          className="flex items-start gap-3.5 border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#0B0F19]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-emerald-50 text-emerald-700">
            <FileSearch className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0B0F19]">3. Export Clean Data</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Download verified invoice tables as CSV spreadsheets or JSON.
            </p>
          </div>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Invoices (Wider 2-Column List with Direct Action Buttons) */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent Invoices"
            description="Click any invoice to inspect extracted fields or review"
            action={
              <Link
                to="/app/documents"
                className="text-xs font-semibold text-[#0B0F19] underline"
              >
                See all files
              </Link>
            }
          />
          {data?.recentDocuments && data.recentDocuments.length > 0 ? (
            <div className="divide-y divide-[#E2E8F0]">
              {data.recentDocuments.map((doc) => (
                <Link
                  key={doc.id}
                  to={`/app/documents/${doc.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-[#F8FAFC]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E7EB] bg-[#F8FAFC] text-[#475569]">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0B0F19]">{doc.title}</p>
                      <p className="text-xs text-[#64748B]">
                        Uploaded on {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={doc.status} />
                    <span className="inline-flex items-center gap-1 border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#0B0F19]">
                      Open <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-[#0B0F19]">No invoices uploaded yet</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Once you upload an invoice, it will appear here with its live status.
              </p>
              <div className="mt-4">
                <Link to="/app/documents">
                  <Button size="sm">Upload Invoice</Button>
                </Link>
              </div>
            </div>
          )}
        </Card>

        {/* Right Column: Clean Status Summary & Plain-English Recent Updates */}
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Where Your Files Stand"
              description="Active status breakdown"
            />
            <div className="space-y-3 p-5">
              {totalDocuments === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Upload at least one invoice to see live status counts.
                </p>
              ) : (
                data?.statusDistribution
                  .filter((row) => row.count > 0)
                  .map((row) => {
                    const pct =
                      totalDocuments > 0 ? Math.round((row.count / totalDocuments) * 100) : 0;
                    const label =
                      PIPELINE_STATUS_LABELS[row.status] ?? row.status.replace(/_/g, ' ');
                    return (
                      <div key={row.status}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#0B0F19]">{label}</span>
                          <span className="text-[#64748B]">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden bg-slate-100">
                          <div
                            className="h-full bg-[#2563EB]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
              )}
              <div className="border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
                Average Speed:{' '}
                <strong className="text-[#0B0F19]">
                  {formatDuration(s?.averageProcessingMs)}
                </strong>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent Updates" description="Latest workspace activity" />
            <div className="divide-y divide-[#E2E8F0]">
              {!data?.recentActivity || data.recentActivity.length === 0 ? (
                <p className="p-5 text-xs text-[#64748B]">No recent updates yet.</p>
              ) : (
                data.recentActivity.slice(0, 6).map((act) => (
                  <div key={act.id} className="px-5 py-3 text-xs">
                    <p className="font-medium text-[#0B0F19]">{formatAuditAction(act.action)}</p>
                    <p className="mt-0.5 text-[#64748B]">
                      {act.actor?.fullName ?? 'System'} &bull;{' '}
                      {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
