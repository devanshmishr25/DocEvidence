import { useQuery } from '@tanstack/react-query';
import { FileSearch } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { documentsApi } from '../../services/api';

export function ExtractionsIndexPage() {
  const { activeOrganizationId } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['documents', activeOrganizationId, 'extractions-list'],
    queryFn: () => documentsApi.list({ page: 1, limit: 30 }),
    enabled: Boolean(activeOrganizationId),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Extractions</h1>
        <p className="text-sm text-[#64748B]">
          Select any document to open the side-by-side extraction inspector, edit fields, or export JSON.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileSearch className="h-5 w-5" />}
          title="No documents available"
          description="Upload an invoice on the Documents page to generate structured extractions."
        />
      ) : (
        <Card className="divide-y divide-[#E2E8F0]">
          {items.map((doc) => (
            <Link
              key={String(doc.id)}
              to={`/app/documents/${String(doc.id)}`}
              className="flex items-center justify-between px-5 py-4 hover:bg-[#F8FAFC]"
            >
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{String(doc.title)}</p>
                <p className="text-xs text-[#64748B]">
                  {String(doc.documentType)} &bull; Updated{' '}
                  {new Date(String(doc.updatedAt)).toLocaleString()}
                </p>
              </div>
              <StatusBadge status={String(doc.status)} />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
