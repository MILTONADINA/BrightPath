import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import VerifyReceiptPage from '@/pages/alumni/outcomes-receipts/VerifyReceiptPage';
import * as api from '@/lib/api/alumni-evidence-receipts';

const state = vi.hoisted(() => ({ school: 'school-a' as string | null }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'person-b' }, getCurrentOrganizationId: () => state.school }),
}));
vi.mock('@/lib/api/alumni-evidence-receipts');

const receipt = (id: string, status: string) => ({
  id,
  family: 'METRIC_VALUES',
  measure_name: `${id} measure`,
  reason_code: 'FIRST_RECORD',
  snapshot_at: '2026-12-01T08:00:00.000Z',
  data_digest: `${id}-digest`,
  status,
  publication_state: null,
});

function page() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <VerifyReceiptPage />
    </QueryClientProvider>
  );
}

describe('FR-019 verify and publish page', () => {
  beforeEach(() => {
    state.school = 'school-a';
    vi.mocked(api.fetchReceipts)
      .mockReset()
      .mockResolvedValue({
        data: [receipt('entered', 'ENTERED'), receipt('submitted', 'SUBMITTED')],
        next_cursor: null,
      } as never);
    vi.mocked(api.verifyReceipt).mockReset().mockResolvedValue(undefined);
    vi.mocked(api.publishReceipt).mockReset().mockRejectedValue(new Error('answer lost'));
  });

  it('verifies the reviewed entered receipt for the selected school', async () => {
    const user = userEvent.setup();
    page();
    await user.click(await screen.findByRole('button', { name: 'Verify' }));
    const [school, row, intent] = vi.mocked(api.verifyReceipt).mock.calls[0];
    expect(school).toBe('school-a');
    expect(row.data_digest).toBe('entered-digest');
    expect(intent).toBeTruthy();
  });

  it('publishes the submitted receipt and keeps one intent after a lost answer', async () => {
    const user = userEvent.setup();
    page();
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await user.click(publish);
    expect(await screen.findByText('The action was not completed. Try again.')).toBeInTheDocument();
    await user.click(publish);
    const calls = vi.mocked(api.publishReceipt).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].id).toBe('submitted');
    expect(calls[1][2]).toBe(calls[0][2]);
  });

  it('says why a person without the named approver role is refused', async () => {
    vi.mocked(api.verifyReceipt).mockRejectedValue({
      response: {
        status: 403,
        data: { error: { code: 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED' } },
      },
    });
    const user = userEvent.setup();
    page();
    await user.click(await screen.findByRole('button', { name: 'Verify' }));
    expect(
      await screen.findByText('The school has not named you as an approver for this figure.')
    ).toBeInTheDocument();
  });

  it('reads nothing without a selected school', () => {
    state.school = null;
    page();
    expect(screen.getByText('No school is selected for this account.')).toBeInTheDocument();
    expect(api.fetchReceipts).not.toHaveBeenCalled();
  });
});
