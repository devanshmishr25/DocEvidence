import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OverviewPage } from './OverviewPage';

vi.mock('../../lib/auth-context', () => ({
  useAuth: () => ({
    activeOrganizationId: 'org-1',
    user: { id: 'u-1', fullName: 'Devansh Mishra', email: 'dev@example.com' },
  }),
}));

vi.mock('../../services/api', () => ({
  analyticsApi: {
    overview: vi.fn().mockResolvedValue({
      summary: {
        totalDocuments: 2,
        processedDocuments: 1,
        pendingDocuments: 0,
        awaitingReview: 1,
        failedJobs: 0,
        averageProcessingMs: 4200,
      },
      statusDistribution: [
        { status: 'REVIEW_REQUIRED', count: 1 },
        { status: 'APPROVED', count: 1 },
        { status: 'FAILED', count: 0 },
      ],
      recentDocuments: [
        {
          id: 'doc-1',
          title: 'vendor-invoice.pdf',
          status: 'REVIEW_REQUIRED',
          createdAt: '2026-12-26T10:00:00.000Z',
        },
      ],
      recentActivity: [
        {
          id: 'act-1',
          action: 'auth.login_success',
          createdAt: '2026-12-26T10:05:00.000Z',
          actor: { fullName: 'Devansh Mishra' },
        },
      ],
    }),
  },
}));

afterEach(() => {
  cleanup();
});

describe('OverviewPage', () => {
  it('renders plain-English next actions, recent invoices, and human-friendly activity labels', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <OverviewPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/1 invoice is waiting for your review/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Review Now$/i })).toHaveAttribute('href', '/app/reviews');
    expect(screen.getByText(/vendor-invoice\.pdf/i)).toBeInTheDocument();
    expect(screen.getByText(/Signed in to workspace/i)).toBeInTheDocument();
    expect(screen.queryByText(/auth\.login_success/i)).not.toBeInTheDocument();
    expect(screen.getByText(/4\.2s per invoice/i)).toBeInTheDocument();
  });
});
