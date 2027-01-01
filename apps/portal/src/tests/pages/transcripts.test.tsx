import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  fetchTranscriptRequestPage: vi.fn(),
  moveTranscriptRequest: vi.fn(),
}));
vi.mock('@/lib/api/transcript-requests', () => api);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { organization_id: 'school-1' } }),
}));

import Queue, { MyTranscriptRequests } from '@/pages/transcripts/TranscriptRequestList';

const row = (status: string) => ({
  id: 'r1',
  student_name: 'Test Learner',
  request_type: 'official',
  purpose: 'transfer',
  status,
  created_at: null,
});
const show = (node: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

describe('transcript requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchTranscriptRequestPage.mockResolvedValue({
      items: [row('pending')],
      next_cursor: null,
    });
  });

  it('keeps one intent for one step through a lost answer', async () => {
    api.moveTranscriptRequest.mockRejectedValue(new Error('lost'));
    show(<Queue />);
    const start = await screen.findByRole('button', { name: /start processing/i });
    await userEvent.click(start);
    await screen.findByText(/was not moved/);
    await waitFor(() => expect(start).toBeEnabled());
    await userEvent.click(start);
    await waitFor(() => expect(api.moveTranscriptRequest).toHaveBeenCalledTimes(2));
    const [first, second] = api.moveTranscriptRequest.mock.calls;
    expect(second).toEqual(first);
    expect(first[1]).toMatchObject({ from_status: 'pending', to_status: 'processing' });
  });

  it('offers no step on a finished request', async () => {
    api.fetchTranscriptRequestPage.mockResolvedValue({
      items: [row('delivered')],
      next_cursor: null,
    });
    show(<Queue />);
    await screen.findByText('Test Learner');
    expect(screen.queryByRole('button', { name: /mark|reject|start/i })).toBeNull();
  });

  it('shows the requester their own without any step', async () => {
    show(<MyTranscriptRequests />);
    await screen.findByText('pending');
    expect(api.fetchTranscriptRequestPage).toHaveBeenCalledWith(true, undefined);
    expect(screen.queryByRole('button', { name: /start processing/i })).toBeNull();
  });
});
