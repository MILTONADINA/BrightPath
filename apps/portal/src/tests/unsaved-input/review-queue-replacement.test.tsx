import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GradeLifecycleReviewPanel } from '@/components/grades/lifecycle-review/GradeLifecycleReviewPanel';
import { mountGuarded, reviewItem } from './guard-test-helper';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
beforeEach(() => {
  api.get.mockReset().mockImplementation((_path: string, config: { params: { cursor?: string } }) => Promise.resolve({ data: {
    items: config.params.cursor ? [] : [reviewItem],
    policy: { id: 'policy-1', version: 1, moderation_required: true },
    pagination: 'LIVE_KEYSET', next_cursor: config.params.cursor ? null : 'page-2',
  } }));
});
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return mountGuarded(<QueryClientProvider client={client}>
    <GradeLifecycleReviewPanel assessmentId="assessment-1" />
  </QueryClientProvider>);
}

describe('review queue context replacement', () => {
  it('allows clean pagination', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByText('No grade versions for this assessment yet.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('does not replace an authored review until discard is confirmed', async () => {
    show();
    const input = await screen.findByLabelText(/Reviewer note/);
    fireEvent.change(input, { target: { value: 'Unfinished review' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByText('Leave this page?')).not.toBeInTheDocument());
    expect(input).toHaveValue('Unfinished review');
    expect(api.get).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No grade versions for this assessment yet.')).toBeInTheDocument();
  });
});
