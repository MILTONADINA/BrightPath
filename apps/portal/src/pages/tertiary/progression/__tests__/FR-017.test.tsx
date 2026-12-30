/**
 * FR-017: reinstatement is a revalidated decision, not a status toggle. The
 * form posts to /deferrals/:id/reinstatement, shows every exact revalidation
 * refusal, and a conflict of interest blocks the form.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReinstatementDialog } from '../ReinstatementDialog';
import { canReinstate, parsePrerequisites } from '../ReinstatementDialog.helpers';
import type { DeferralItem } from '../progression-api';
import { DEFERRAL_ID, ORG, refusal, renderWithClient } from './write-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const DEFERRAL: DeferralItem = {
  id: DEFERRAL_ID,
  learner_ref: 'L-5',
  kind: 'DEFERRAL',
  outcome: 'APPROVED',
  state: 'DEFERRED',
  effective_from: '2026-01-01',
  effective_to: '2026-12-31',
  version_no: 1,
  supersedes_id: null,
  superseded_by_id: null,
};

describe('FR-017 reinstatement request', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('offers reinstatement only on the current approved deferral', () => {
    expect(canReinstate(DEFERRAL)).toBe(true);
    expect(canReinstate({ ...DEFERRAL, superseded_by_id: 'x', state: 'REINSTATED' })).toBe(false);
    expect(canReinstate({ ...DEFERRAL, outcome: 'REFUSED', state: 'REFUSED' })).toBe(false);
    expect(canReinstate({ ...DEFERRAL, kind: 'REINSTATEMENT', state: 'REINSTATEMENT' })).toBe(false);
    expect(parsePrerequisites(' MATH101\n\nMATH101\nPHY100 ')).toEqual(['MATH101', 'PHY100']);
  });

  it('shows each exact revalidation refusal instead of toggling a status', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(
      refusal(409, 'TERTIARY.REINSTATEMENT.REFUSED', { reasons: ['programme_withdrawn', 'prerequisites_unmet'] }),
    );
    renderWithClient(<ReinstatementDialog organizationId={ORG} deferral={DEFERRAL} open onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/Reinstatement effective from/), '2027-01-10');
    await user.type(screen.getByLabelText(/Prerequisites the learner now satisfies/), 'MATH101');
    await user.click(screen.getByRole('button', { name: 'Request reinstatement' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/tertiary/deferrals/${DEFERRAL_ID}/reinstatement`);
    expect(body).toMatchObject({ effective_from: '2027-01-10', satisfied_prerequisites: ['MATH101'] });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const list = await screen.findByRole('list', { name: 'Revalidation refusals' });
    expect(list).toHaveTextContent('The programme is no longer available.');
    expect(list).toHaveTextContent('does not meet the current programme prerequisites');
    expect(screen.queryByText(/Reinstatement recorded/)).not.toBeInTheDocument();
  });

  it('blocks the form on a conflict of interest', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(refusal(403, 'TERTIARY.REVIEWER.CONFLICT_OF_INTEREST'));
    renderWithClient(<ReinstatementDialog organizationId={ORG} deferral={DEFERRAL} open onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/Reinstatement effective from/), '2027-01-10');
    await user.click(screen.getByRole('button', { name: 'Request reinstatement' }));
    expect(await screen.findByText('This form is blocked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request reinstatement' })).toBeDisabled();
  });
});
