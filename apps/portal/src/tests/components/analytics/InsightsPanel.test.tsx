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

  // INV-TRUTH-247. The shape the backend exception filter sends: the stable name is
  // `error.message`; `error.code` is only the status fallback.
  const refusal = (message: string) => ({
    response: { status: 503, data: { success: false, data: null, error: { code: 'SERVICE_UNAVAILABLE', message } } },
  });
  const figure = { category: 'finance', severity: 'info', title: 'Fees on track', description: 'Collections at 80%', affectedCount: 3 };

  it.each([
    ['GEMINI_NOT_CONFIGURED', 'AI insights are not set up'],
    ['GEMINI_UNAVAILABLE', 'AI insights are temporarily unavailable'],
  ])('shows %s as its own unavailable state, not as a load failure', async (code, title) => {
    h.get.mockRejectedValue(refusal(code));
    wrap();
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.queryByText('Failed to load insights')).not.toBeInTheDocument();
    expect(screen.queryByText('Add more student data to unlock AI insights')).not.toBeInTheDocument();
  });

  // The app's query client retries a 503; a refusal is an answer, not a glitch.
  it.each(['GEMINI_NOT_CONFIGURED', 'GEMINI_UNAVAILABLE'])(
    'asks once and shows %s at once, even where the query client retries',
    async (code) => {
      h.get.mockRejectedValue(refusal(code));
      const qc = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 60000 } } });
      render(<QueryClientProvider client={qc}><InsightsPanel /></QueryClientProvider>);
      expect(await screen.findByRole('alert')).toHaveTextContent('AI insights are');
      expect(h.get).toHaveBeenCalledTimes(1);
    },
  );

  it('keeps the query client retries for any other failure', async () => {
    h.get.mockRejectedValue(new Error('gateway'));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 0 } } });
    render(<QueryClientProvider client={qc}><InsightsPanel /></QueryClientProvider>);
    expect(await screen.findByText('Failed to load insights')).toBeInTheDocument();
    expect(h.get).toHaveBeenCalledTimes(3);
  });

  it('offers no retry when no AI account is set up', async () => {
    h.get.mockRejectedValue(refusal('GEMINI_NOT_CONFIGURED'));
    wrap();
    await screen.findByText('AI insights are not set up');
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it.each([
    ['GEMINI_NOT_CONFIGURED', 'AI insights are not set up'],
    ['GEMINI_UNAVAILABLE', 'AI insights are temporarily unavailable'],
  ])('a refresh refused with %s removes the earlier figures and shows the state', async (code, title) => {
    h.get.mockResolvedValue({ data: { insights: [figure] } });
    h.post.mockRejectedValue(refusal(code));
    wrap();
    await screen.findByText('Fees on track');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh insights' }));
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.queryByText('Fees on track')).not.toBeInTheDocument();
    expect(screen.queryByText('Affects 3 students')).not.toBeInTheDocument();
    expect(h.toastError).not.toHaveBeenCalled();
  });

  it('a later read refused by the provider shows no figure from the earlier answer', async () => {
    h.get.mockResolvedValueOnce({ data: { insights: [figure] } }).mockRejectedValue(refusal('GEMINI_UNAVAILABLE'));
    h.post.mockResolvedValue({ data: {} });
    wrap();
    await screen.findByText('Fees on track');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh insights' }));
    expect(await screen.findByText('AI insights are temporarily unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Fees on track')).not.toBeInTheDocument();
  });

  it('a refresh that succeeds after a refusal brings the answer back', async () => {
    h.get.mockResolvedValue({ data: { insights: [figure] } });
    h.post.mockRejectedValueOnce(refusal('GEMINI_UNAVAILABLE')).mockResolvedValue({ data: {} });
    wrap();
    await screen.findByText('Fees on track');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh insights' }));
    await screen.findByText('AI insights are temporarily unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Fees on track')).toBeInTheDocument();
    expect(screen.queryByText('AI insights are temporarily unavailable')).not.toBeInTheDocument();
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
