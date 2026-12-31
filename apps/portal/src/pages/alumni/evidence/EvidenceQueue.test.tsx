import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EvidenceQueue } from './EvidenceQueue';

// BP-ALUMNI-EVIDENCE-PENDING-READ-AC-001 / RECEIPT-READ-AC-001: submit and
// publish pick from what the school's reads list; a refused read is never
// shown as empty.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ME = '33333333-3333-4333-8333-333333333333';
const submission = (id: string, by: string) => ({
  submission_id: id,
  subject_key: `subject ${id}`,
  policy_version_ref: 'policy-1',
  reason: 'scheduled',
  submitted_by: by,
  snapshot_at: '2026-01-02T00:00:00Z',
  expires_at: '2027-01-02T00:00:00Z',
});
const receipt = (id: string, submitted: boolean) => ({
  receipt_id: id,
  snapshot_at: '2026-01-02T00:00:00Z',
  expires_at: '2027-01-02T00:00:00Z',
  policy_version_ref: 'policy-1',
  reason: `receipt ${id}`,
  submitted,
});
const page = (data: unknown[]) => ({ data: { data, next_cursor: null } });

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <EvidenceQueue family="geography" organizationId={SCHOOL} userId={ME} />
    </QueryClientProvider>,
  );
}

describe('EvidenceQueue', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset().mockResolvedValue({ data: {} });
  });

  it('submits a listed receipt and publishes another person’s submission', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('evidence-receipts')
          ? page([receipt('r1', false), receipt('r2', true)])
          : page([submission('s1', 'someone-else'), submission('s2', ME)]),
      ),
    );
    show();
    await screen.findByText(/receipt r1/);
    expect(screen.getAllByRole('button', { name: /^submit for review/i })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^submit for review/i }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/alumni/outcomes/evidence/geography',
        { organization_id: SCHOOL, receipt_id: 'r1' },
        expect.anything(),
      ),
    );
    const publish = await screen.findAllByRole('button', { name: /^publish/i });
    expect(publish).toHaveLength(1);
    await waitFor(() => expect(publish[0]).toBeEnabled());
    fireEvent.click(publish[0]);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/alumni/outcomes/evidence/geography/s1/publish',
        { organization_id: SCHOOL },
        expect.anything(),
      ),
    );
    expect(get).toHaveBeenCalledWith(
      `/alumni/outcomes/schools/${SCHOOL}/evidence-submissions/geography`,
      { params: { limit: 25 } },
    );
  });

  it('shows a failed read as failed, not as nothing waiting', async () => {
    get.mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findAllByRole('alert')).toHaveLength(2);
    expect(screen.queryByText(/nothing is waiting/i)).toBeNull();
    expect(screen.queryByText(/no verified receipt/i)).toBeNull();
  });
});
