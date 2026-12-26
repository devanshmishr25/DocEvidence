import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../lib/toast-context';
import { DeveloperApiPage } from './DeveloperApiPage';

const mocks = vi.hoisted(() => ({
  listKeys: vi.fn(),
  createKey: vi.fn(),
  revokeKey: vi.fn(),
  listKeyLogs: vi.fn(),
}));

vi.mock('../../lib/auth-context', () => ({
  useAuth: () => ({
    activeOrganizationId: 'org-1',
    activeMembership: { organizationId: 'org-1', organizationName: 'Acme Pvt Ltd', role: 'OWNER' },
  }),
}));

vi.mock('../../services/api', () => ({
  developerApi: {
    listKeys: mocks.listKeys,
    createKey: mocks.createKey,
    revokeKey: mocks.revokeKey,
    listKeyLogs: mocks.listKeyLogs,
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DeveloperApiPage', () => {
  it('validates label, creates key, displays one-time secret modal, tests key live, and revokes key', async () => {
    mocks.listKeys.mockResolvedValue({
      items: [
        {
          id: 'key-1',
          name: 'Existing ERP Key',
          keyPrefix: 'dmk_live_1234567',
          revokedAt: null,
          expiresAt: null,
          lastUsedAt: null,
        },
      ],
    });
    mocks.listKeyLogs.mockResolvedValue({ items: [] });
    mocks.createKey.mockResolvedValue({
      apiKey: { id: 'key-2', name: 'Live Test Key', keyPrefix: 'dmk_live_abcdef0' },
      plaintextKey: 'dmk_live_abcdef0123456789',
    });
    mocks.revokeKey.mockResolvedValue({ id: 'key-1', revokedAt: '2026-12-26T00:00:00Z' });

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ items: [], pagination: { page: 1, limit: 5, total: 0 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>
            <DeveloperApiPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Existing ERP Key/i)).toBeInTheDocument();

    // 1. Short label shows validation error instead of silently doing nothing
    fireEvent.click(screen.getByRole('button', { name: /Create API Key/i }));
    expect(await screen.findByText(/Enter at least 2 characters/i)).toBeInTheDocument();

    // 2. Create API key succeeds and shows modal + pre-fills Live Key Tester
    fireEvent.change(screen.getByLabelText(/New API Key Label/i), {
      target: { value: 'Live Test Key' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create API Key/i }));

    expect(await screen.findByText(/Copy Your New API Key/i)).toBeInTheDocument();
    expect(screen.getByText('dmk_live_abcdef0123456789')).toBeInTheDocument();

    // 3. Test API key directly via X-API-Key
    fireEvent.click(screen.getByRole('button', { name: /Run Live Test/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/documents?limit=5',
        expect.objectContaining({
          headers: { 'X-API-Key': 'dmk_live_abcdef0123456789' },
        }),
      );
    });
    expect(await screen.findByText(/HTTP 200 OK/i)).toBeInTheDocument();

    // 4. Revoke existing key
    fireEvent.click(screen.getByRole('button', { name: /Revoke/i }));
    await waitFor(() => {
      expect(mocks.revokeKey).toHaveBeenCalledWith('key-1');
    });
  });
});
