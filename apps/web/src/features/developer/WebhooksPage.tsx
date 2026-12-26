import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WebhookEventType } from '@documind/contracts';
import { Copy, Plus, Trash2, Webhook } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { developerApi } from '../../services/api';

const ALL_EVENTS: WebhookEventType[] = [
  'job.completed',
  'job.failed',
  'extraction.review_required',
  'review.approved',
  'review.rejected',
];

export function WebhooksPage() {
  const { activeOrganizationId, activeMembership } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = activeMembership?.role === 'OWNER' || activeMembership?.role === 'ADMIN';

  const [url, setUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<WebhookEventType[]>([
    'review.approved',
    'job.completed',
  ]);
  const [signingSecret, setSigningSecret] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['webhooks', activeOrganizationId],
    queryFn: () => developerApi.listWebhooks(),
    enabled: Boolean(activeOrganizationId && isAdmin),
  });

  const { data: deliveriesData } = useQuery({
    queryKey: ['webhook-deliveries', inspectId],
    queryFn: () => developerApi.listWebhookDeliveries(inspectId!),
    enabled: Boolean(inspectId),
  });

  const createMutation = useMutation({
    mutationFn: () => developerApi.createWebhook({ url: url.trim(), events: selectedEvents }),
    onSuccess: (res) => {
      setUrl('');
      setSigningSecret(res.signingSecret);
      void queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Webhook creation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      developerApi.toggleWebhook(id, isActive),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['webhooks'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => developerApi.deleteWebhook(id),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Webhook endpoint removed' });
      void queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
  });

  if (!isAdmin) {
    return (
      <EmptyState
        icon={<Webhook className="h-5 w-5" />}
        title="Admin permissions required"
        description="Only organization OWNER or ADMIN users can configure webhooks."
      />
    );
  }

  const endpoints = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Webhooks</h1>
        <p className="text-sm text-[#64748B]">
          Receive HMAC-SHA256 signed event payloads when documents complete processing or pass review.
        </p>
      </div>

      <Card className="p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim() && selectedEvents.length > 0) createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full min-w-0 sm:min-w-[240px] sm:flex-1">
              <label htmlFor="wh-url" className="block text-xs font-medium text-[#0F172A]">
                Endpoint URL
              </label>
              <input
                id="wh-url"
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://erp.company.com/webhooks/documind"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <Button type="submit" loading={createMutation.isPending}>
              <Plus className="h-4 w-4" /> Add Endpoint
            </Button>
          </div>
          <div className="flex flex-wrap gap-3">
            {ALL_EVENTS.map((ev) => (
              <label key={ev} className="inline-flex items-center gap-1.5 text-xs text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={selectedEvents.includes(ev)}
                  onChange={(e) =>
                    setSelectedEvents((cur) =>
                      e.target.checked ? [...cur, ev] : cur.filter((x) => x !== ev),
                    )
                  }
                  className="accent-[#2563EB]"
                />
                <span className="font-mono">{ev}</span>
              </label>
            ))}
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Configured Endpoints" />
        {endpoints.length === 0 ? (
          <p className="p-5 text-xs text-[#64748B]">No webhook endpoints configured yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {endpoints.map((ep) => {
              const id = String(ep.id);
              const isActive = Boolean(ep.isActive);
              const events = (ep.events as string[]) ?? [];
              return (
                <div key={id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="font-mono text-sm font-medium text-[#0F172A]">{String(ep.url)}</p>
                    <p className="mt-1 text-xs text-[#64748B]">Events: {events.join(', ')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => setInspectId(id)}>
                      Deliveries
                    </Button>
                    <Button
                      size="sm"
                      variant={isActive ? 'secondary' : 'outline'}
                      onClick={() => toggleMutation.mutate({ id, isActive: !isActive })}
                    >
                      {isActive ? 'Enabled' : 'Paused'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(id)}
                      aria-label="Delete webhook"
                      className="rounded-lg border border-[#E2E8F0] p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {inspectId && (
        <Card>
          <CardHeader
            title="Webhook Delivery History"
            action={
              <Button size="sm" variant="ghost" onClick={() => setInspectId(null)}>
                Close
              </Button>
            }
          />
          <div className="divide-y divide-[#E2E8F0]">
            {(deliveriesData?.items ?? []).length === 0 ? (
              <p className="p-5 text-xs text-[#64748B]">No delivery attempts recorded yet.</p>
            ) : (
              deliveriesData?.items.map((d) => (
                <div key={String(d.id)} className="flex items-center justify-between px-5 py-3 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-[#0F172A]">
                      {String(d.eventType)}
                    </span>
                    <span className="ml-2 text-[#64748B]">
                      HTTP {d.httpStatus ? String(d.httpStatus) : 'N/A'} &bull; Attempts:{' '}
                      {String(d.attemptCount)}
                    </span>
                  </div>
                  <StatusBadge status={String(d.status)} />
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(signingSecret)}
        onClose={() => setSigningSecret(null)}
        title="Webhook Signing Secret"
      >
        <p className="text-xs text-[#64748B]">
          Use this secret to verify the <code>X-DocuMind-Signature</code> HMAC-SHA256 header.
        </p>
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <code className="flex-1 break-all font-mono text-xs">{signingSecret}</code>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (signingSecret) {
                void navigator.clipboard.writeText(signingSecret);
                addToast({ type: 'success', title: 'Copied signing secret' });
              }
            }}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
        </div>
      </Modal>
    </div>
  );
}
