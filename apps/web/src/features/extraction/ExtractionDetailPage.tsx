import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InvoicePayload, ValidationSummary } from '@documind/contracts';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  History,
  Play,
  Plus,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { documentsApi, extractionApi, reviewsApi } from '../../services/api';

function toNullableNumber(val: string): number | null {
  if (!val.trim()) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function ExtractionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { activeOrganizationId, activeMembership } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const canEditOrReview =
    activeMembership?.role === 'OWNER' ||
    activeMembership?.role === 'ADMIN' ||
    activeMembership?.role === 'REVIEWER';

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [formPayload, setFormPayload] = useState<InvoicePayload | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['extraction', activeOrganizationId, id],
    queryFn: () => extractionApi.getCurrent(id!),
    enabled: Boolean(activeOrganizationId && id),
  });

  const { data: versionsData } = useQuery({
    queryKey: ['extraction-versions', activeOrganizationId, id],
    queryFn: () => extractionApi.listVersions(id!),
    enabled: Boolean(activeOrganizationId && id),
  });

  useEffect(() => {
    if (!id || !activeOrganizationId) return;
    let objectUrl: string | null = null;
    documentsApi
      .previewBlob(id)
      .then(({ blob, contentType }) => {
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
        setPreviewMime(contentType);
      })
      .catch(() => {
        setPreviewUrl(null);
      });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, activeOrganizationId]);

  const extraction = data?.extraction as
    | {
        id: string;
        versionNumber: number;
        provider: string;
        modelName: string;
        extractionMethod: string;
        ocrUsed: boolean;
        editedByHuman: boolean;
        rawNormalizedPayload: InvoicePayload;
        validationSummary: ValidationSummary;
        fields: Array<{
          id: string;
          fieldPath: string;
          fieldValue: string | null;
          isUncertain: boolean;
          confidenceNote: string;
          sourcePage: number | null;
          supportingText: string | null;
        }>;
        reviews: Array<{
          id: string;
          decision: string;
          comment: string | null;
          createdAt: string;
          reviewer: { fullName: string; email: string };
        }>;
      }
    | null
    | undefined;

  useEffect(() => {
    if (extraction?.rawNormalizedPayload) {
      setFormPayload(structuredClone(extraction.rawNormalizedPayload));
    }
  }, [extraction?.id]);

  const saveMutation = useMutation({
    mutationFn: () =>
      extractionApi.updateFields(extraction!.id, formPayload!, 'Manual extraction edit'),
    onSuccess: () => {
      addToast({ type: 'success', title: 'New extraction version saved' });
      void queryClient.invalidateQueries({ queryKey: ['extraction', activeOrganizationId, id] });
      void queryClient.invalidateQueries({ queryKey: ['extraction-versions', activeOrganizationId, id] });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (decision: 'APPROVED' | 'REJECTED') =>
      reviewsApi.submit(extraction!.id, {
        decision,
        comment: reviewComment.trim() || undefined,
        updatedPayload: formPayload ?? undefined,
      }),
    onSuccess: (_res, decision) => {
      setReviewComment('');
      addToast({
        type: 'success',
        title: decision === 'APPROVED' ? 'Extraction approved' : 'Extraction rejected',
      });
      void queryClient.invalidateQueries({ queryKey: ['extraction', activeOrganizationId, id] });
      void queryClient.invalidateQueries({ queryKey: ['reviews'] });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Review submission failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const reprocessMutation = useMutation({
    mutationFn: () => documentsApi.startProcess(id!),
    onSuccess: () => {
      addToast({ type: 'info', title: 'Processing job started' });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const handleExportJson = async () => {
    if (!id) return;
    const exported = await extractionApi.exportJson(id);
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = async () => {
    if (!id) return;
    const { blob } = await extractionApi.exportCsvBlob(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <Skeleton className="h-[600px] w-full rounded-xl" />;

  const doc = data?.document as { id: string; title: string; status: string } | undefined;
  if (!doc) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="Document not found"
        description="This document does not exist in the active organization."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="break-all text-xl font-bold text-[#0F172A]">{doc.title}</h1>
            <StatusBadge status={doc.status} />
          </div>
          {extraction && (
            <p className="mt-1 text-xs text-[#64748B]">
              Version {extraction.versionNumber} &bull; Provider: {extraction.provider} (
              {extraction.modelName}) &bull; Method: {extraction.extractionMethod}
              {extraction.editedByHuman ? ' • Human Edited' : ' • AI Generated (Unapproved)'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => reprocessMutation.mutate()}>
            <Play className="h-3.5 w-3.5" /> Reprocess
          </Button>
          {extraction && (
            <>
              <Button variant="secondary" size="sm" onClick={() => void handleExportJson()}>
                <Download className="h-3.5 w-3.5" /> Export JSON
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleExportCsv()}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Side-by-side layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Original Document Preview */}
        <Card className="overflow-hidden lg:col-span-5">
          <CardHeader title="Original Document Preview" />
          <div className="flex h-[360px] items-center justify-center bg-slate-100 p-2 sm:h-[520px] lg:h-[680px]">
            {!previewUrl ? (
              <p className="text-xs text-[#64748B]">Preview unavailable</p>
            ) : previewMime.includes('pdf') ? (
              <iframe
                title="Invoice PDF Preview"
                src={previewUrl}
                className="h-full w-full rounded-lg border border-slate-200 bg-white"
              />
            ) : (
              <img
                src={previewUrl}
                alt={doc.title}
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            )}
          </div>
        </Card>

        {/* Right: Structured Extraction, Validation & Review */}
        <div className="space-y-6 lg:col-span-7">
          {!extraction || !formPayload ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No extraction produced yet"
              description="Processing is still running or failed. Trigger processing or check Processing Jobs for error details."
              action={
                <Button onClick={() => reprocessMutation.mutate()}>
                  <Play className="h-4 w-4" /> Start Processing
                </Button>
              }
            />
          ) : (
            <>
              {/* Validation Banner */}
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  {extraction.validationSummary.isValid &&
                  extraction.validationSummary.warnings.length === 0 ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  )}
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-[#0F172A]">
                      Deterministic Validation:{' '}
                      {extraction.validationSummary.isValid ? 'Passed' : 'Errors Detected'}
                    </p>
                    {extraction.validationSummary.errors.map((e, i) => (
                      <p key={i} className="mt-1 text-rose-700">
                        &bull; [{e.fieldPath}] {e.message}
                      </p>
                    ))}
                    {extraction.validationSummary.warnings.map((w, i) => (
                      <p key={i} className="mt-1 text-amber-700">
                        &bull; [{w.fieldPath}] {w.message}
                      </p>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Editable Structured Invoice Form */}
              <Card>
                <CardHeader
                  title="Extracted Invoice Fields"
                  description="Edit any field to create a new immutable extraction version"
                  action={
                    canEditOrReview && (
                      <Button
                        size="sm"
                        loading={saveMutation.isPending}
                        onClick={() => saveMutation.mutate()}
                      >
                        <Save className="h-3.5 w-3.5" /> Save Changes
                      </Button>
                    )
                  }
                />
                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Invoice Number</label>
                    <input
                      disabled={!canEditOrReview}
                      value={formPayload.invoiceNumber ?? ''}
                      onChange={(e) =>
                        setFormPayload({ ...formPayload, invoiceNumber: e.target.value || null })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Vendor Name</label>
                    <input
                      disabled={!canEditOrReview}
                      value={formPayload.vendor.name ?? ''}
                      onChange={(e) =>
                        setFormPayload({
                          ...formPayload,
                          vendor: { ...formPayload.vendor, name: e.target.value || null },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Vendor GSTIN</label>
                    <input
                      disabled={!canEditOrReview}
                      value={formPayload.vendor.gstin ?? ''}
                      onChange={(e) =>
                        setFormPayload({
                          ...formPayload,
                          vendor: { ...formPayload.vendor, gstin: e.target.value || null },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Currency (ISO)</label>
                    <input
                      disabled={!canEditOrReview}
                      value={formPayload.currency ?? ''}
                      onChange={(e) =>
                        setFormPayload({ ...formPayload, currency: e.target.value || null })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Invoice Date</label>
                    <input
                      disabled={!canEditOrReview}
                      value={formPayload.invoiceDate ?? ''}
                      placeholder="YYYY-MM-DD"
                      onChange={(e) =>
                        setFormPayload({ ...formPayload, invoiceDate: e.target.value || null })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Due Date</label>
                    <input
                      disabled={!canEditOrReview}
                      value={formPayload.dueDate ?? ''}
                      placeholder="YYYY-MM-DD"
                      onChange={(e) =>
                        setFormPayload({ ...formPayload, dueDate: e.target.value || null })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Subtotal</label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={!canEditOrReview}
                      value={formPayload.subtotal ?? ''}
                      onChange={(e) =>
                        setFormPayload({
                          ...formPayload,
                          subtotal: toNullableNumber(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B]">Tax</label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={!canEditOrReview}
                      value={formPayload.tax ?? ''}
                      onChange={(e) =>
                        setFormPayload({ ...formPayload, tax: toNullableNumber(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#64748B]">Total Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={!canEditOrReview}
                      value={formPayload.total ?? ''}
                      onChange={(e) =>
                        setFormPayload({ ...formPayload, total: toNullableNumber(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm font-semibold"
                    />
                  </div>
                </div>

                {/* Line Items */}
                <div className="border-t border-[#E2E8F0] px-5 py-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Line Items ({formPayload.lineItems.length})
                    </h3>
                    {canEditOrReview && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setFormPayload({
                            ...formPayload,
                            lineItems: [
                              ...formPayload.lineItems,
                              { description: '', quantity: 1, unitPrice: 0, amount: 0 },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Item
                      </Button>
                    )}
                  </div>
                  <div className="mt-3 space-y-3">
                    {formPayload.lineItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-2 gap-2 border border-[#E2E8F0] p-2.5 sm:grid-cols-12 sm:border-0 sm:p-0">
                        <input
                          disabled={!canEditOrReview}
                          placeholder="Description"
                          value={item.description ?? ''}
                          onChange={(e) => {
                            const next = [...formPayload.lineItems];
                            next[idx] = { ...item, description: e.target.value || null };
                            setFormPayload({ ...formPayload, lineItems: next });
                          }}
                          className="col-span-2 rounded border border-[#E2E8F0] px-2 py-1.5 text-xs sm:col-span-5 sm:py-1"
                        />
                        <input
                          type="number"
                          disabled={!canEditOrReview}
                          placeholder="Qty"
                          value={item.quantity ?? ''}
                          onChange={(e) => {
                            const next = [...formPayload.lineItems];
                            next[idx] = { ...item, quantity: toNullableNumber(e.target.value) };
                            setFormPayload({ ...formPayload, lineItems: next });
                          }}
                          className="col-span-1 rounded border border-[#E2E8F0] px-2 py-1.5 text-xs sm:col-span-2 sm:py-1"
                        />
                        <input
                          type="number"
                          disabled={!canEditOrReview}
                          placeholder="Unit"
                          value={item.unitPrice ?? ''}
                          onChange={(e) => {
                            const next = [...formPayload.lineItems];
                            next[idx] = { ...item, unitPrice: toNullableNumber(e.target.value) };
                            setFormPayload({ ...formPayload, lineItems: next });
                          }}
                          className="col-span-1 rounded border border-[#E2E8F0] px-2 py-1.5 text-xs sm:col-span-2 sm:py-1"
                        />
                        <input
                          type="number"
                          disabled={!canEditOrReview}
                          placeholder="Amount"
                          value={item.amount ?? ''}
                          onChange={(e) => {
                            const next = [...formPayload.lineItems];
                            next[idx] = { ...item, amount: toNullableNumber(e.target.value) };
                            setFormPayload({ ...formPayload, lineItems: next });
                          }}
                          className="col-span-1 rounded border border-[#E2E8F0] px-2 py-1.5 text-xs sm:col-span-2 sm:py-1"
                        />
                        {canEditOrReview && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = formPayload.lineItems.filter((_, i) => i !== idx);
                              setFormPayload({ ...formPayload, lineItems: next });
                            }}
                            aria-label="Remove line item"
                            className="col-span-1 flex items-center justify-center rounded border border-[#E2E8F0] text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Human Review Decision Panel */}
              {canEditOrReview && (
                <Card>
                  <CardHeader
                    title="Human Review Decision"
                    description="Approving or rejecting records an immutable decision in the audit log"
                  />
                  <div className="space-y-3 p-5">
                    <textarea
                      rows={2}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Review notes (required if rejecting)..."
                      className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        loading={reviewMutation.isPending}
                        onClick={() => reviewMutation.mutate('APPROVED')}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Approve Extraction
                      </Button>
                      <Button
                        variant="danger"
                        loading={reviewMutation.isPending}
                        onClick={() => reviewMutation.mutate('REJECTED')}
                      >
                        <XCircle className="h-4 w-4" /> Reject Extraction
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {/* Evidence & Version History */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Card>
                  <CardHeader title="Source Evidence" description="Field provenance & uncertainty" />
                  <div className="max-h-56 divide-y divide-[#E2E8F0] overflow-y-auto px-4">
                    {extraction.fields.length === 0 ? (
                      <p className="py-4 text-xs text-[#64748B]">No field evidence entries.</p>
                    ) : (
                      extraction.fields.map((f) => (
                        <div key={f.id} className="py-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-medium text-[#0F172A]">{f.fieldPath}</span>
                            <span className="text-[11px] text-[#64748B]">
                              {f.sourcePage ? `Page ${f.sourcePage}` : f.confidenceNote}
                            </span>
                          </div>
                          {f.supportingText && (
                            <p className="mt-1 truncate text-[11px] text-[#64748B]">
                              &ldquo;{f.supportingText}&rdquo;
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                <Card>
                  <CardHeader
                    title="Versions & Review History"
                    action={<History className="h-4 w-4 text-[#64748B]" />}
                  />
                  <div className="max-h-56 divide-y divide-[#E2E8F0] overflow-y-auto px-4">
                    {(versionsData?.items ?? []).map((v) => (
                      <div key={String(v.id)} className="py-2.5 text-xs">
                        <div className="flex items-center justify-between font-medium text-[#0F172A]">
                          <span>
                            v{String(v.versionNumber)} ({String(v.extractionMethod)})
                          </span>
                          {Boolean(v.isCurrent) && (
                            <span className="text-[11px] text-[#2563EB]">Current</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          {new Date(String(v.createdAt)).toLocaleString()}
                        </p>
                      </div>
                    ))}
                    {extraction.reviews.map((r) => (
                      <div key={r.id} className="py-2.5 text-xs">
                        <span className="font-semibold text-[#0F172A]">{r.decision}</span> by{' '}
                        {r.reviewer.fullName}
                        {r.comment && <p className="mt-0.5 text-[#64748B]">{r.comment}</p>}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
