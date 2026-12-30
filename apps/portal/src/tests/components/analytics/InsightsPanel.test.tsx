import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), toastError: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: h.get, post: h.post } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { error: h.toastError } }));

import { InsightsPanel } from '@/components/analytics/InsightsPanel';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><InsightsPanel /></QueryClientProvider>);
};

describe('InsightsPanel', () => {
  beforeEach(() => {
    h.get.mockReset();
    h.post.mockReset();
    h.toastError.mockReset();
  });

  it('reads /analytics/insights and lists each insight with its affected-student count', async () => {
    h.get.mockResolvedValue({ data: { insights: [
      { category: 'attendance', severity: 'warning', title: 'Chronic absence rising', description: 'Form 2 absence up 12%', affectedCount: 14 },
      { category: 'finance', severity: 'info', title: 'Fees on track', description: 'Collections at 80%', affectedCount: 0 },
    ] } });
    wrap();
    expect(await screen.findByText('Chronic absence rising')).toBeInTheDocument();
    expect(screen.getByText('Affects 14 students')).toBeInTheDocument();
    expect(screen.getByText('Fees on track')).toBeInTheDocument();
    expect(screen.queryByText('Affects 0 students')).not.toBeInTheDocument();
    expect(h.get).toHaveBeenCalledWith('/analytics/insights');
  });

  it('shows the unlock hint when there are no insights', async () => {
    h.get.mockResolvedValue({ data: { insights: [] } });
    wrap();
    expect(await screen.findByText('Add more student data to unlock AI insights')).toBeInTheDocument();
  });

  it('shows "Failed to load insights" with a Retry that posts a refresh when the read fails', async () => {
    h.get.mockRejectedValue(new Error('denied'));
    h.post.mockResolvedValue({ data: {} });
    wrap();
    expect(await screen.findByText('Failed to load insights')).toBeInTheDocument();
    expect(screen.queryByText('Add more student data to unlock AI insights')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledWith('/analytics/insights/refresh'));
  });

  it('reports a failed refresh with an error toast', async () => {
    h.get.mockResolvedValue({ data: { insights: [] } });
    h.post.mockRejectedValue(new Error('denied'));
    wrap();
    await screen.findByText('Add more student data to unlock AI insights');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh insights' }));
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith('Failed to refresh insights. Please try again.'));
  });
});
