import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Eye,
  FileText,
  Play,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { documentsApi } from '../../services/api';

export function DocumentsPage() {
  const { activeOrganizationId, activeMembership } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);

  const canUpload = activeMembership?.role !== 'REVIEWER';
  const canDelete = activeMembership?.role === 'OWNER' || activeMembership?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['documents', activeOrganizationId, page, search, statusFilter, typeFilter],
    queryFn: () =>
      documentsApi.list({
        page,
        limit: 15,
        search: search || undefined,
        status: statusFilter || undefined,
        documentType: typeFilter || undefined,
      }),
    enabled: Boolean(activeOrganizationId),
  });

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) => documentsApi.upload(files),
    onSuccess: (res) => {
      setSelectedFiles([]);
      const dupes = res.documents.filter((d) => d.duplicateWarning);
      addToast({
        type: 'success',
        title: `Uploaded ${res.documents.length} document(s)`,
        description: dupes.length
          ? `${dupes.length} duplicate checksum match(es) detected.`
          : 'Processing jobs have been queued.',
      });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload file',
      });
    },
  });

  const processMutation = useMutation({
    mutationFn: (id: string) => documentsApi.startProcess(id),
    onSuccess: () => {
      addToast({ type: 'info', title: 'Processing job queued' });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Failed to queue job',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Document deleted' });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const handleDownload = async (id: string, filename: string) => {
    try {
      const { blob } = await documentsApi.downloadBlob(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Download failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0B0F19]">Upload &amp; Files</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Add PDF, PNG, or JPG invoices to read vendor details, check tax totals, and review side-by-side.
        </p>
      </div>

      {/* Drag & Drop / File Upload Area */}
      {canUpload && (
        <Card
          className={`p-5 transition-colors ${
            dragActive ? 'border-[#2563EB] bg-[#EFF6FF]/60' : 'bg-white'
          }`}
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const dropped = Array.from(e.dataTransfer.files ?? []);
              if (dropped.length > 0) setSelectedFiles(dropped);
            }}
            className="flex flex-col gap-4 border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#EFF6FF] text-[#2563EB]">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#0B0F19]">
                  Drop invoices here or choose files
                </h2>
                <p className="text-xs text-[#64748B]">
                  Supports PDF, PNG, and JPG/JPEG (up to 15 MB per file, max 10 files).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B0F19] hover:bg-slate-50">
                Choose Files
                <input
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
                />
              </label>
              <Button
                disabled={selectedFiles.length === 0}
                loading={uploadMutation.isPending}
                onClick={() => uploadMutation.mutate(selectedFiles)}
              >
                Upload &amp; Extract {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}
              </Button>
            </div>
          </div>

          {selectedFiles.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 pt-1">
              {selectedFiles.map((f) => (
                <span
                  key={f.name}
                  className="border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#0B0F19]"
                >
                  {f.name} ({Math.round(f.size / 1024)} KB)
                </span>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoices by filename..."
            className="w-full border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0B0F19] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#0B0F19] focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="UPLOADED">Uploaded</option>
          <option value="PROCESSING">Reading Invoice</option>
          <option value="REVIEW_REQUIRED">Needs Review</option>
          <option value="COMPLETED">Completed</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="FAILED">Failed</option>
        </select>
        <select
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#0B0F19] focus:outline-none"
        >
          <option value="">All Types</option>
          <option value="INVOICE">Invoice</option>
          <option value="UNKNOWN">Unknown</option>
        </select>
      </div>

      {/* Document Table */}
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No matching documents"
          description="Upload an invoice above or adjust your search filters."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Uploaded</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((doc) => {
                  const id = String(doc.id);
                  const title = String(doc.title);
                  const versions = (doc.versions as Array<Record<string, unknown>> | undefined) ?? [];
                  const latestVer = versions[0];
                  const sizeKb = latestVer
                    ? `${Math.max(1, Math.round(Number(latestVer.fileSizeBytes) / 1024))} KB`
                    : '-';
                  return (
                    <tr key={id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <Link
                          to={`/app/documents/${id}`}
                          className="font-medium text-[#0F172A] hover:text-[#2563EB]"
                        >
                          {title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {String(doc.documentType)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={String(doc.status)} />
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">{sizeKb}</td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {new Date(String(doc.createdAt)).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/app/documents/${id}`}
                            title="Inspect extraction"
                            className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {canUpload && (
                            <button
                              type="button"
                              title="Process document"
                              onClick={() => processMutation.mutate(id)}
                              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                            >
                              <Play className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Download original"
                            onClick={() => void handleDownload(id, title)}
                            className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              title="Delete document"
                              onClick={() => deleteMutation.mutate(id)}
                              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
