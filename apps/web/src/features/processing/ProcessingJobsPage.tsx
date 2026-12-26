import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { jobsApi } from '../../services/api';

export function ProcessingJobsPage() {
  const { activeOrganizationId } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['jobs', activeOrganizationId, statusFilter],
    queryFn: () => jobsApi.list({ status: statusFilter || undefined, limit: 30 }),
    enabled: Boolean(activeOrganizationId),
  });

  const retryMutation = useMutation({
    mutationFn: (jobId: string) => jobsApi.retry(jobId),
    onSuccess: () => {
      addToast({ type: 'info', title: 'Retry job queued' });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Retry failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const jobs = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Processing Jobs</h1>
          <p className="text-sm text-[#64748B]">
            Monitor asynchronous BullMQ OCR, AI extraction, and validation jobs.
          </p>
        </div>

        <select
          aria-label="Filter jobs by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
        >
          <option value="">All Job Statuses</option>
          <option value="QUEUED">Queued</option>
          <option value="PROCESSING">Processing</option>
          <option value="VALIDATION_PENDING">Validation Pending</option>
          <option value="REVIEW_REQUIRED">Review Required</option>
          <option value="COMPLETED">Completed</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Cpu className="h-5 w-5" />}
          title="No processing jobs recorded"
          description="Jobs are created automatically when you upload or manually trigger document processing."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Stage / Error</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {jobs.map((job) => {
                  const jobId = String(job.id);
                  const status = String(job.status);
                  const doc = job.document as { id: string; title: string } | undefined;
                  return (
                    <tr key={jobId} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        {doc ? (
                          <Link
                            to={`/app/documents/${doc.id}`}
                            className="font-medium text-[#0F172A] hover:text-[#2563EB]"
                          >
                            {doc.title}
                          </Link>
                        ) : (
                          <span className="font-mono text-xs">{jobId.slice(0, 8)}</span>
                        )}
                        <div className="font-mono text-[11px] text-[#64748B]">{jobId.slice(0, 8)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={status} />
                      </td>
                      <td className="max-w-xs px-4 py-3 text-xs">
                        <p className="text-[#0F172A]">{String(job.currentStage)}</p>
                        {Boolean(job.errorMessage) && (
                          <p className="mt-0.5 text-rose-600">{String(job.errorMessage)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {job.durationMs !== null && job.durationMs !== undefined
                          ? `${String(job.durationMs)} ms`
                          : '-'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {new Date(String(job.createdAt)).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {status === 'FAILED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={retryMutation.isPending}
                            onClick={() => retryMutation.mutate(jobId)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Retry
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
