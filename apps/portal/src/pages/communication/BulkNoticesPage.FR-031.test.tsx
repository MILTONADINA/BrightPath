/** Feature 09 FR-031: the bulk notice screen, gated by the live projection. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  admitted: new Set<string>(),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: state.get, post: state.post },
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: state.admitted }),
}));

import BulkNoticesPage from './bulk-notices/BulkNoticesPage';

const CLASS = '50000000-0000-4000-8000-000000000001';
const NOTICE = {
  id: '70000000-0000-4000-8000-000000000001',
  class_name: 'Form 1',
  title: 'Closing day',
  body: 'School closes on Friday.',
  status: 'pending',
  estimated_count: 3,
  recipient_count: 0,
  requested_by_me: false,
  created_at: '2026-12-30T08:00:00.000Z',
  transport: 'TEST',
};

function answer(url: string) {
  if (url.endsWith('/audiences')) {
    return { items: [{ class_id: CLASS, class_name: 'Form 1' }], next_cursor: null };
  }
  if (url.endsWith('/approvals')) return { items: [NOTICE], next_cursor: null };
  return { items: [], next_cursor: null };
}

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <BulkNoticesPage />
    </QueryClientProvider>,
  );
}

describe('FR-031 bulk notices screen', () => {
  beforeEach(() => {
    state.admitted = new Set();
    state.get.mockReset().mockImplementation(async (url: string) => ({ data: answer(url) }));
    state.post.mockReset().mockResolvedValue({ data: NOTICE });
  });

  it('offers nothing and reads nothing without a grant', () => {
    show();
    expect(screen.getByText("This is not available in your school's release.")).toBeInTheDocument();
    expect(state.get).not.toHaveBeenCalled();
  });

  it('drafts for a class picked from the server list, with no typed id', async () => {
    state.admitted = new Set(['communication.message.send']);
    show();
    expect(screen.getByText(/nothing is sent to anyone/i)).toBeInTheDocument();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /class/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Form 1' }));
    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Closing day' } });
    fireEvent.change(screen.getByLabelText(/message/i), { target: { value: 'Friday.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0]).toEqual([
      '/communication/bulk-notices',
      { intent_id: expect.any(String), class_id: CLASS, title: 'Closing day', body: 'Friday.' },
    ]);
    expect(screen.queryByText('Waiting for approval')).not.toBeInTheDocument();
  });

  it('lets an approver decide a notice another person drafted', async () => {
    state.admitted = new Set(['communication.dispatch']);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Closing day' }));
    await waitFor(() =>
      expect(state.post).toHaveBeenCalledWith(
        `/communication/bulk-notices/${NOTICE.id}/decision`,
        { decision: 'approve' },
      ),
    );
    expect(screen.queryByRole('button', { name: 'Send for approval' })).not.toBeInTheDocument();
  });

  it('shows a failed read as a failure with a retry, never as an empty list', async () => {
    state.admitted = new Set(['communication.dispatch']);
    state.get.mockReset().mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No notices yet.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
