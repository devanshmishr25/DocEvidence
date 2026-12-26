import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from './HomePage';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('HomePage', () => {
  it('renders the hero heading, primary CTAs, and four highlight cards', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /Transform Your Documents Into Actionable Intelligence/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByRole('link', { name: /Get Started/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: /Explore Platform/i })).toBeInTheDocument();
    expect(screen.getByText(/Intelligent Document Processing/i)).toBeInTheDocument();
    expect(screen.getByText(/AI-Powered Data Extraction/i)).toBeInTheDocument();
    expect(screen.getByText(/Automated Validation/i)).toBeInTheDocument();
    expect(screen.getByText(/Human-in-the-Loop Review/i)).toBeInTheDocument();
  });

  it('switches workflow tabs, workspace tabs, and team role views cleanly', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('tab', { name: /^Verify Totals$/i }));
    expect(screen.getByRole('tab', { name: /^Verify Totals$/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: /^Processing Jobs$/i }));
    expect(screen.getByText(/Live Processing Stages/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /AP Reviewer/i }));
    expect(screen.getByText(/Compare the original vendor PDF side-by-side/i)).toBeInTheDocument();
  });

  it('auto-advances the 5 journey stages on a 4.5s loop and pauses when Stop is clicked', () => {
    vi.useFakeTimers();
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('tab', { name: /^Upload$/i })).toHaveAttribute('aria-selected', 'true');
    act(() => {
      vi.advanceTimersByTime(4600);
    });
    expect(screen.getByRole('tab', { name: /^Extract$/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Stop auto-slide/i }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByRole('tab', { name: /^Extract$/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Start auto-slide/i }));
    act(() => {
      vi.advanceTimersByTime(4600);
    });
    expect(screen.getByRole('tab', { name: /^Verify Totals$/i })).toHaveAttribute('aria-selected', 'true');
  });
});
