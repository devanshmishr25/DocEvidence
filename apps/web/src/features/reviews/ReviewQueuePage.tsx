import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { reviewsApi } from '../../services/api';

export function ReviewQueuePage() {
  const { activeOrganizationId, activeMembership } = useAuth();
  const canReview =
    activeMembership?.role === 'OWNER' ||
    activeMembership?.role === 'ADMIN' ||
    activeMembership?.role === 'REVIEWER';

  const { data, isLoading } = useQuery({
    queryKey: ['reviews', 'queue', activeOrganizationId],
    queryFn: () => reviewsApi.queue(),
    enabled: Boolean(activeOrganizationId && canReview),
  });

  if (!canReview) {
    return (
      <EmptyState
        icon={<CheckSquare className="h-5 w-5" />}
        title="Reviewer role required"
        description="Your current organization role (MEMBER) can upload and view documents, while OWNER, ADMIN, or REVIEWER roles perform approval decisions."
      />
    );
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Human Review Queue</h1>
        <p className="text-sm text-[#64748B]">
          Documents flagged by deterministic validation or awaiting explicit human sign-off.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="Review queue is empty"
          description="No documents are currently awaiting human review in this organization."
        />
      ) : (
        <Card className="divide-y divide-[#E2E8F0]">
          {items.map((doc) => {
            const extractions = (doc.extractions as Array<Record<string, unknown>> | undefined) ?? [];
            const ext = extractions[0];
            const validation = ext?.validationSummary as
              | { errors?: unknown[]; warnings?: unknown[] }
              | undefined;
            const errCount = validation?.errors?.length ?? 0;
            const warnCount = validation?.warnings?.length ?? 0;

            return (
              <div
                key={String(doc.id)}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-[#0F172A]">
                      {String(doc.title)}
                    </span>
                    <StatusBadge status={String(doc.status)} />
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Validation: {errCount} error(s), {warnCount} warning(s) &bull; Updated{' '}
                    {new Date(String(doc.updatedAt)).toLocaleString()}
                  </p>
                </div>
                <Link to={`/app/documents/${String(doc.id)}`}>
                  <Button size="sm">
                    Inspect &amp; Review <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
