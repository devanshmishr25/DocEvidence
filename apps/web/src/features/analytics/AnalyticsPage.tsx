import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth-context';
import { analyticsApi } from '../../services/api';

export function AnalyticsPage() {
  const { activeOrganizationId } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'overview', activeOrganizationId],
    queryFn: () => analyticsApi.overview(),
    enabled: Boolean(activeOrganizationId),
  });

  if (isLoading) return <Skeleton className="h-72 w-full rounded-xl" />;

  const s = data?.summary;
  const maxDaily = Math.max(1, ...(data?.documentsOverTime.map((d) => d.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Analytics</h1>
        <p className="text-sm text-[#64748B]">
          Operational metrics aggregated directly from stored documents and processing jobs.
        </p>
      </div>

      {(s?.totalDocuments ?? 0) === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="No analytics data yet"
          description="Upload and process invoices to view throughput over time, status breakdowns, and average job latency."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Documents Uploaded Over Time (Last 14 Days)"
              description="Actual daily document count"
            />
            <div className="p-5">
              {data?.documentsOverTime.length === 0 ? (
                <p className="text-xs text-[#64748B]">No documents in the last 14 days.</p>
              ) : (
                <div className="space-y-3">
                  {data?.documentsOverTime.map((pt) => (
                    <div key={pt.date} className="flex items-center gap-3 text-xs">
                      <span className="w-24 font-mono text-[#64748B]">{pt.date}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#2563EB]"
                          style={{ width: `${Math.round((pt.count / maxDaily) * 100)}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-semibold text-[#0F172A]">{pt.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Processing Outcomes & Review Workload"
              description="Current organization totals"
            />
            <div className="space-y-3 p-5 text-sm">
              <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span className="text-[#64748B]">Total Documents</span>
                <span className="font-semibold text-[#0F172A]">{s?.totalDocuments}</span>
              </div>
              <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span className="text-[#64748B]">Approved by Human</span>
                <span className="font-semibold text-emerald-700">{s?.approvedDocuments}</span>
              </div>
              <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span className="text-[#64748B]">Awaiting Review</span>
                <span className="font-semibold text-amber-700">{s?.awaitingReview}</span>
              </div>
              <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span className="text-[#64748B]">Rejected</span>
                <span className="font-semibold text-rose-700">{s?.rejectedDocuments}</span>
              </div>
              <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span className="text-[#64748B]">Failed Processing Jobs</span>
                <span className="font-semibold text-rose-700">{s?.failedJobs}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Average Processing Duration</span>
                <span className="font-semibold text-[#0F172A]">
                  {s?.averageProcessingMs !== null && s?.averageProcessingMs !== undefined
                    ? `${s.averageProcessingMs} ms`
                    : 'N/A'}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}

      <Card className="p-5 text-xs text-[#64748B]">
        <strong className="text-[#0F172A]">AI Accuracy Measurement Policy:</strong> DocuMind AI does
        not display fabricated extraction accuracy percentages. Field-level exact match and numeric
        accuracy are measured offline against our synthetic evaluation dataset via{' '}
        <code>services/ai-service/app/evaluation/evaluator.py</code>.
      </Card>
    </div>
  );
}
