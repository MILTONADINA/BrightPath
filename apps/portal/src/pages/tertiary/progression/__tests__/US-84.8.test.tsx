/**
 * US-84.8: deferral and reinstatement are versioned decisions reachable only
 * for a holder of the deferral decision capability; reinstatement is offered
 * only on the current approved deferral; ordinary rows never show a reason.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeferralPanel } from '../DeferralPanel';
import { DEFERRAL_ID, ORG, denied, renderWithClient } from './write-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const CURRENT = {
  id: DEFERRAL_ID, learner_ref: 'L-7', kind: 'DEFERRAL', outcome: 'APPROVED', state: 'DEFERRED',
  effective_from: '2026-01-01', effective_to: '2026-12-31', version_no: 1,
  supersedes_id: null, superseded_by_id: null,
};
const OLD = {
  ...CURRENT, id: 'old-1', learner_ref: 'L-8', state: 'REINSTATED', superseded_by_id: 'r-1',
};

function page(actions: { decide: boolean; read_reason: boolean }) {
  api.get.mockImplementation((path: string) =>
    path === '/tertiary/deferrals'
      ? Promise.resolve({ data: { data: [CURRENT, OLD], next_cursor: null, actions } })
      : Promise.reject(denied()),
  );
}

describe('US-84.8 deferral and reinstatement entry points', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('shows no decision control without the deferral decision capability', async () => {
    page({ decide: false, read_reason: false });
    renderWithClient(<DeferralPanel organizationId={ORG} />);
    expect(await screen.findByText('L-7')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record deferral decision' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Request reinstatement for/ })).not.toBeInTheDocument();
  });

  it('offers reinstatement only on the current approved deferral', async () => {
    page({ decide: true, read_reason: false });
    renderWithClient(<DeferralPanel organizationId={ORG} />);
    expect(await screen.findByRole('button', { name: 'Record deferral decision' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Request reinstatement for L-7/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Request reinstatement for L-8/ })).not.toBeInTheDocument();
  });

  it('opens the reinstatement form without changing any status locally', async () => {
    const user = userEvent.setup();
    page({ decide: true, read_reason: false });
    renderWithClient(<DeferralPanel organizationId={ORG} />);
    await user.click(await screen.findByRole('button', { name: /Request reinstatement for L-7/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/checks the programme as it is today/)).toBeInTheDocument();
    expect(screen.getAllByText('Deferred').length).toBeGreaterThan(0);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('opens the deferral form with no pre-filled dates and a separate protected reason section', async () => {
    const user = userEvent.setup();
    page({ decide: true, read_reason: false });
    renderWithClient(<DeferralPanel organizationId={ORG} />);
    await user.click(await screen.findByRole('button', { name: 'Record deferral decision' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Effective to/)).toHaveValue('');
    expect(within(dialog).getByRole('group', { name: /Protected reason/ })).toBeInTheDocument();
  });
});
