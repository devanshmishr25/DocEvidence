import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Workflow } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { orgApi } from '../../services/api';

export function WorkflowsPage() {
  const { activeOrganizationId, activeMembership } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canEdit = activeMembership?.role === 'OWNER' || activeMembership?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['organization', activeOrganizationId],
    queryFn: () => orgApi.getOne(activeOrganizationId!),
    enabled: Boolean(activeOrganizationId),
  });

  const [autoProcessOnUpload, setAutoProcessOnUpload] = useState(true);
  const [requireReviewOnLowConfidence, setRequireReviewOnLowConfidence] = useState(true);
  const [notifyOnJobFailure, setNotifyOnJobFailure] = useState(true);
  const [notifyOnReviewRequired, setNotifyOnReviewRequired] = useState(true);
  const [defaultCurrency, setDefaultCurrency] = useState('INR');

  useEffect(() => {
    const s = data?.organization?.settings as Record<string, unknown> | undefined;
    if (!s) return;
    setAutoProcessOnUpload(s.autoProcessOnUpload !== false);
    setRequireReviewOnLowConfidence(s.requireReviewOnLowConfidence !== false);
    setNotifyOnJobFailure(s.notifyOnJobFailure !== false);
    setNotifyOnReviewRequired(s.notifyOnReviewRequired !== false);
    if (typeof s.defaultCurrency === 'string') setDefaultCurrency(s.defaultCurrency);
  }, [data?.organization?.id]);

  const mutation = useMutation({
    mutationFn: () =>
      orgApi.update(activeOrganizationId!, {
        settings: {
          autoProcessOnUpload,
          requireReviewOnLowConfidence,
          notifyOnJobFailure,
          notifyOnReviewRequired,
          defaultCurrency,
        },
      }),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Processing workflow rules saved' });
      void queryClient.invalidateQueries({ queryKey: ['organization', activeOrganizationId] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Processing Workflows</h1>
        <p className="text-sm text-[#64748B]">
          Configure automated ingestion, validation routing, and notification rules for this organization.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Invoice Pipeline Automation Rules"
          description="Persisted in PostgreSQL organization settings and enforced on every upload and job"
          action={
            canEdit && (
              <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
                <Save className="h-4 w-4" /> Save Rules
              </Button>
            )
          }
        />
        <div className="divide-y divide-[#E2E8F0] px-5">
          <label className="flex items-center justify-between py-4 text-sm">
            <div>
              <p className="font-medium text-[#0F172A]">Auto-process documents on upload</p>
              <p className="text-xs text-[#64748B]">
                Immediately enqueue a BullMQ OCR + Gemini extraction job after upload.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={autoProcessOnUpload}
              onChange={(e) => setAutoProcessOnUpload(e.target.checked)}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <label className="flex items-center justify-between py-4 text-sm">
            <div>
              <p className="font-medium text-[#0F172A]">Route uncertain or invalid extractions to Review Queue</p>
              <p className="text-xs text-[#64748B]">
                Enforce human verification whenever deterministic math checks or required fields fail.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={requireReviewOnLowConfidence}
              onChange={(e) => setRequireReviewOnLowConfidence(e.target.checked)}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <label className="flex items-center justify-between py-4 text-sm">
            <div>
              <p className="font-medium text-[#0F172A]">Notify on review required</p>
              <p className="text-xs text-[#64748B]">Emit real-time workspace notifications and webhooks.</p>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={notifyOnReviewRequired}
              onChange={(e) => setNotifyOnReviewRequired(e.target.checked)}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <label className="flex items-center justify-between py-4 text-sm">
            <div>
              <p className="font-medium text-[#0F172A]">Notify on processing failure</p>
              <p className="text-xs text-[#64748B]">Emit alerts when a job exhausts retries.</p>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={notifyOnJobFailure}
              onChange={(e) => setNotifyOnJobFailure(e.target.checked)}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-between py-4 text-sm">
            <div>
              <p className="font-medium text-[#0F172A]">Default Organization Currency</p>
              <p className="text-xs text-[#64748B]">3-letter ISO-4217 code used as reference.</p>
            </div>
            <input
              type="text"
              maxLength={3}
              disabled={!canEdit}
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())}
              className="w-24 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-center text-sm font-mono uppercase"
            />
          </div>
        </div>
      </Card>

      <Card className="bg-[#EFF6FF]/60 p-5">
        <div className="flex items-start gap-3">
          <Workflow className="mt-0.5 h-5 w-5 text-[#2563EB]" />
          <div className="text-xs text-[#64748B]">
            <p className="font-semibold text-[#0F172A]">
              Roadmap Note: Custom Multi-Step Visual Workflow Builder (Planned)
            </p>
            <p className="mt-1">
              Visual conditional branching for Purchase Orders, Receipts, and Contracts is planned
              after Invoice Intelligence stabilization. Use the active automation rules above and{' '}
              <strong>Webhooks</strong> for event-driven external integrations today.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
