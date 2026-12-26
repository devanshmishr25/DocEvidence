import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, Play, Plus, RefreshCw, Terminal, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { developerApi } from '../../services/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

const TESTABLE_ENDPOINTS = [
  { path: '/documents?limit=5', label: 'GET /api/v1/documents?limit=5' },
  { path: '/analytics/overview', label: 'GET /api/v1/analytics/overview' },
  { path: '/reviews/queue', label: 'GET /api/v1/reviews/queue' },
  { path: '/jobs?limit=5', label: 'GET /api/v1/jobs?limit=5' },
] as const;

type SnippetLang = 'curl' | 'javascript' | 'python';

interface TestResult {
  status: number;
  ok: boolean;
  durationMs: number;
  body: string;
}

export function DeveloperApiPage() {
  const { activeOrganizationId, activeMembership } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = activeMembership?.role === 'OWNER' || activeMembership?.role === 'ADMIN';

  const [keyName, setKeyName] = useState('');
  const [keyNameError, setKeyNameError] = useState<string | null>(null);
  const [expiryDays, setExpiryDays] = useState('');
  const [plaintextKey, setPlaintextKey] = useState<string | null>(null);

  const [testApiKey, setTestApiKey] = useState('');
  const [testEndpoint, setTestEndpoint] = useState<string>(TESTABLE_ENDPOINTS[0].path);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [snippetLang, setSnippetLang] = useState<SnippetLang>('curl');

  const { data: keysData, isLoading } = useQuery({
    queryKey: ['api-keys', activeOrganizationId],
    queryFn: () => developerApi.listKeys(),
    enabled: Boolean(activeOrganizationId && isAdmin),
  });

  const {
    data: logsData,
    isFetching: refreshingLogs,
    refetch: refetchLogs,
  } = useQuery({
    queryKey: ['api-key-logs', activeOrganizationId],
    queryFn: () => developerApi.listKeyLogs(),
    enabled: Boolean(activeOrganizationId && isAdmin),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      developerApi.createKey({
        name: keyName.trim(),
        expiresInDays: expiryDays ? Number(expiryDays) : undefined,
      }),
    onSuccess: (res) => {
      setKeyName('');
      setKeyNameError(null);
      setPlaintextKey(res.plaintextKey);
      setTestApiKey(res.plaintextKey);
      addToast({ type: 'success', title: 'API key created' });
      void queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Failed to create API key',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => developerApi.revokeKey(id),
    onSuccess: () => {
      addToast({ type: 'success', title: 'API key revoked' });
      void queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Failed to revoke API key',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (keyName.trim().length < 2) {
      setKeyNameError('Enter at least 2 characters for the API key label.');
      return;
    }
    setKeyNameError(null);
    createMutation.mutate();
  };

  const handleTestKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = testApiKey.trim();
    if (!trimmed) {
      addToast({ type: 'error', title: 'Paste an active API key first' });
      return;
    }

    setTestingKey(true);
    const startedAt = performance.now();
    try {
      const res = await fetch(`${API_BASE}${testEndpoint}`, {
        method: 'GET',
        headers: {
          'X-API-Key': trimmed,
        },
      });
      const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
      const rawText = await res.text();
      let formattedBody = rawText;
      try {
        formattedBody = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep raw response if non-JSON
      }

      setTestResult({
        status: res.status,
        ok: res.ok,
        durationMs,
        body: formattedBody,
      });

      window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ['api-keys'] });
        void queryClient.invalidateQueries({ queryKey: ['api-key-logs'] });
      }, 250);
    } catch (err) {
      setTestResult({
        status: 0,
        ok: false,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        body: err instanceof Error ? err.message : 'Network error calling API endpoint',
      });
    } finally {
      setTestingKey(false);
    }
  };

  if (!isAdmin) {
    return (
      <EmptyState
        icon={<KeyRound className="h-5 w-5" />}
        title="Admin permissions required"
        description="Only organization OWNER or ADMIN users can create and revoke API keys."
      />
    );
  }

  const keys = keysData?.items ?? [];
  const logs = logsData?.items ?? [];

  const originBase =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const displayKey = testApiKey.trim() || 'dmk_live_your_api_key_here';

  const snippets: Record<SnippetLang, string> = {
    curl: `curl -s "${originBase}${API_BASE}${testEndpoint}" \\\n  -H "X-API-Key: ${displayKey}"`,
    javascript: `const res = await fetch("${originBase}${API_BASE}${testEndpoint}", {\n  headers: { "X-API-Key": "${displayKey}" }\n});\nconst data = await res.json();\nconsole.log(data);`,
    python: `import requests\n\nres = requests.get(\n    "${originBase}${API_BASE}${testEndpoint}",\n    headers={"X-API-Key": "${displayKey}"},\n    timeout=10,\n)\nprint(res.status_code, res.json())`,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0B0F19]">Developer API</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Create hashed API keys, verify live requests with <code className="font-mono text-xs text-[#0B0F19]">X-API-Key</code>, and inspect request logs.
        </p>
      </div>

      {/* Create Key */}
      <Card className="p-5">
        <form onSubmit={handleCreateSubmit} className="grid gap-3 md:grid-cols-[1fr_180px_auto] md:items-end" noValidate>
          <div>
            <label htmlFor="api-key-name" className="block text-xs font-semibold text-[#0B0F19]">
              New API Key Label
            </label>
            <input
              id="api-key-name"
              type="text"
              value={keyName}
              onChange={(e) => {
                setKeyName(e.target.value);
                if (keyNameError) setKeyNameError(null);
              }}
              placeholder="e.g., ERP Sync Production"
              className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="api-key-expiry" className="block text-xs font-semibold text-[#0B0F19]">
              Expiration
            </label>
            <select
              id="api-key-expiry"
              value={expiryDays}
              onChange={(e) => setExpiryDays(e.target.value)}
              className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
            >
              <option value="">Never expires</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year</option>
            </select>
          </div>

          <Button type="submit" loading={createMutation.isPending}>
            <Plus className="h-4 w-4" /> Create API Key
          </Button>
        </form>
        {keyNameError && <p className="mt-2 text-xs text-rose-600">{keyNameError}</p>}
      </Card>

      {/* Keys Table */}
      <Card>
        <CardHeader title="Issued API Keys" description="Stored securely as SHA-256 hashes" />
        {isLoading ? (
          <div className="p-5">
            <Skeleton className="h-32 w-full" />
          </div>
        ) : keys.length === 0 ? (
          <p className="p-5 text-xs text-[#64748B]">No API keys created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Prefix</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Last Used</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {keys.map((k) => {
                  const id = String(k.id);
                  const revoked = Boolean(k.revokedAt);
                  const expired = Boolean(k.expiresAt && new Date(String(k.expiresAt)) < new Date());
                  return (
                    <tr key={id}>
                      <td className="px-4 py-3 font-medium text-[#0B0F19]">{String(k.name)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                        {String(k.keyPrefix)}...
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {revoked ? (
                          <span className="border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                            Revoked
                          </span>
                        ) : expired ? (
                          <span className="border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                            Expired
                          </span>
                        ) : (
                          <span className="border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {k.expiresAt ? new Date(String(k.expiresAt)).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {k.lastUsedAt ? new Date(String(k.lastUsedAt)).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!revoked && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={revokeMutation.isPending}
                            onClick={() => revokeMutation.mutate(id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Revoke
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Live API Key Tester & Quick Integration Code */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Test API Key Live"
            description="Send a real request using X-API-Key without browser session tokens"
            icon={<Play className="h-4 w-4" />}
          />
          <form onSubmit={handleTestKey} className="space-y-4 p-5">
            <div>
              <label htmlFor="test-api-key" className="block text-xs font-semibold text-[#0B0F19]">
                X-API-Key Header Value
              </label>
              <input
                id="test-api-key"
                type="text"
                value={testApiKey}
                onChange={(e) => setTestApiKey(e.target.value)}
                placeholder="Paste dmk_live_... key here"
                className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full min-w-0 sm:min-w-[200px] sm:flex-1">
                <label htmlFor="test-endpoint" className="block text-xs font-semibold text-[#0B0F19]">
                  Endpoint
                </label>
                <select
                  id="test-endpoint"
                  value={testEndpoint}
                  onChange={(e) => setTestEndpoint(e.target.value)}
                  className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
                >
                  {TESTABLE_ENDPOINTS.map((ep) => (
                    <option key={ep.path} value={ep.path}>
                      {ep.label}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" variant="dark" loading={testingKey}>
                <Play className="h-3.5 w-3.5" /> Run Live Test
              </Button>
            </div>

            {testResult && (
              <div className="border border-[#E5E7EB] bg-[#F8FAFC]">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3 py-2 text-xs">
                  <span
                    className={`font-mono font-semibold ${
                      testResult.ok ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    HTTP {testResult.status} {testResult.ok ? 'OK' : 'ERROR'}
                  </span>
                  <span className="font-mono text-[#64748B]">{testResult.durationMs} ms</span>
                </div>
                <pre className="dm-scroll max-h-52 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-[#0B0F19]">
                  {testResult.body}
                </pre>
              </div>
            )}
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Quick Integration Examples"
            description="Copy-ready snippets for scripts, ERP connectors, and backend services"
            icon={<Terminal className="h-4 w-4" />}
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(snippets[snippetLang]);
                  addToast({ type: 'success', title: 'Copied code snippet' });
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
            }
          />
          <div className="p-5">
            <div className="flex border-b border-[#E5E7EB]">
              {(['curl', 'javascript', 'python'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSnippetLang(lang)}
                  className={`border-b-2 px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
                    snippetLang === lang
                      ? 'border-[#0B0F19] text-[#0B0F19]'
                      : 'border-transparent text-[#64748B] hover:text-[#0B0F19]'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
            <pre className="dm-scroll mt-4 overflow-x-auto border border-[#E5E7EB] bg-[#0B0F19] p-4 font-mono text-xs leading-relaxed text-slate-100">
              <code>{snippets[snippetLang]}</code>
            </pre>
          </div>
        </Card>
      </div>

      {/* Usage Logs */}
      <Card>
        <CardHeader
          title="Recent API Usage Logs"
          description="Requests authenticated via X-API-Key"
          action={
            <Button
              size="sm"
              variant="outline"
              loading={refreshingLogs}
              onClick={() => void refetchLogs()}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Logs
            </Button>
          }
        />
        {logs.length === 0 ? (
          <p className="p-5 text-xs text-[#64748B]">
            No API key requests recorded yet. Use &ldquo;Test API Key Live&rdquo; above to send a test call.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Path</th>
                  <th className="px-4 py-2.5">Key</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Duration</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {logs.map((l) => {
                  const status = Number(l.statusCode);
                  const keyInfo = l.apiKey as { name?: string; keyPrefix?: string } | undefined;
                  return (
                    <tr key={String(l.id)}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#0B0F19]">
                        {String(l.method)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#475569]">{String(l.path)}</td>
                      <td className="px-4 py-2.5 text-[#475569]">
                        {keyInfo?.name ?? keyInfo?.keyPrefix ?? '-'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`font-mono font-semibold ${
                            status >= 200 && status < 300 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">{String(l.durationMs)} ms</td>
                      <td className="px-4 py-2.5 text-[#64748B]">
                        {new Date(String(l.createdAt)).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(plaintextKey)}
        onClose={() => setPlaintextKey(null)}
        title="Copy Your New API Key"
      >
        <p className="text-xs text-[#64748B]">
          This key is displayed only once. It has also been pre-filled in &ldquo;Test API Key Live&rdquo; below so you can verify it right now.
        </p>
        <div className="mt-3 flex items-center gap-2 border border-[#E5E7EB] bg-[#F8FAFC] p-3">
          <code className="flex-1 break-all font-mono text-xs text-[#0B0F19]">{plaintextKey}</code>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (plaintextKey) {
                void navigator.clipboard.writeText(plaintextKey);
                addToast({ type: 'success', title: 'Copied API key' });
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
