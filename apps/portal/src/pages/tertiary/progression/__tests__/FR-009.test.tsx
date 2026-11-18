/**
 * FR-009: deferral is a versioned decision with a separately captured
 * protected reason and evidence, an explicit return policy, no default
 * duration, and consequences that come from the approved policy.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeferralDecisionDialog } from '../DeferralDecisionDialog';
import { OFFERING_ID, ORG, POLICY_ID, renderWithClient } from './write-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const POLICY = {
  id: POLICY_ID,
  policy_kind: 'deferral',
  version_no: 2,
  status: 'published',
  body: {
    max_interval_days: 365,
    appeal_window_days: 14,
    consequences: { academic: 'Credits held', fee: 'No tuition charged', access: 'Library only', return: 'Rejoin at next intake' },
  },
};

function mockReads() {
  api.get.mockImplementation((path: string) =>
    path === '/tertiary/policies'
      ? Promise.resolve({ data: { data: [POLICY], next_cursor: null } })
      : Promise.resolve({ data: { deferral_id: 'x', consequences: POLICY.body.consequences, revalidation: null } }),
  );
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: RegExp, option: RegExp) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('FR-009 deferral decision form', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    mockReads();
  });

  it('assumes no default duration and shows consequences from the selected policy', async () => {
    const user = userEvent.setup();
    renderWithClient(<DeferralDecisionDialog organizationId={ORG} open onClose={vi.fn()} />);
    expect(screen.getByLabelText(/Effective from/)).toHaveValue('');
    expect(screen.getByLabelText(/Effective to/)).toHaveValue('');
    await choose(user, /Deferral policy version/, /Version 2/);
    const summary = screen.getByRole('region', { name: 'Set by the approved policy' });
    expect(within(summary).getByText('365 days', { exact: false })).toBeInTheDocument();
    expect(within(summary).getByText('No tuition charged')).toBeInTheDocument();
  });

  it('refuses an interval longer than the policy allows before sending anything', async () => {
    const user = userEvent.setup();
    renderWithClient(<DeferralDecisionDialog organizationId={ORG} open onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/Learner reference/), 'L-9');
    await user.type(screen.getByLabelText(/Programme offering id/), OFFERING_ID);
    await choose(user, /Deferral policy version/, /Version 2/);
    await choose(user, /^Outcome/, /Approve the deferral/);
    await user.type(screen.getByLabelText(/Effective from/), '2027-01-01');
    await user.type(screen.getByLabelText(/Effective to/), '2029-01-01');
    await user.type(screen.getByLabelText(/Requested at/), '2026-11-01T09:00');
    await user.type(screen.getByLabelText(/^Reason/), 'Family circumstances');
    await user.click(screen.getByRole('button', { name: 'Record deferral decision' }));
    expect(await screen.findByText(/allows at most 365 days/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('sends the protected reason and evidence reference only to the decision route', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({
      data: {
        id: 'def-1', kind: 'DEFERRAL', outcome: 'APPROVED', effective_from: '2027-01-01',
        effective_to: '2027-06-30', notice_ref: 'notice-a', appeal_until: '2026-12-01T00:00:00Z',
        version_no: 1, supersedes_id: null, replayed: false,
      },
    });
    renderWithClient(<DeferralDecisionDialog organizationId={ORG} open onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/Learner reference/), 'L-9');
    await user.type(screen.getByLabelText(/Programme offering id/), OFFERING_ID);
    await choose(user, /Deferral policy version/, /Version 2/);
    await choose(user, /^Outcome/, /Approve the deferral/);
    await user.type(screen.getByLabelText(/Effective from/), '2027-01-01');
    await user.type(screen.getByLabelText(/Effective to/), '2027-06-30');
    await user.type(screen.getByLabelText(/Requested at/), '2026-11-01T09:00');
    await user.type(screen.getByLabelText(/^Reason/), 'Medical treatment');
    await user.type(screen.getByLabelText(/Evidence reference/), 'doc-77');
    expect(screen.getByRole('region', { name: 'Notice preview' })).not.toHaveTextContent('Medical treatment');
    await user.click(screen.getByRole('button', { name: 'Record deferral decision' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/tertiary/deferrals');
    expect(body).toMatchObject({
      policy_version_id: POLICY_ID, effective_from: '2027-01-01', effective_to: '2027-06-30',
      reason_text: 'Medical treatment', evidence_ref: 'doc-77', outcome: 'APPROVED',
    });
    expect(body).not.toHaveProperty('consequences');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Recorded consequences/)).toBeInTheDocument();
  });
});
