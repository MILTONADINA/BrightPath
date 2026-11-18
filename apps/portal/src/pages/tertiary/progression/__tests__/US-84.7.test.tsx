/**
 * US-84.7: standing write buttons appear only for the backend-granted
 * capability; discontinuation is a separate authority; a correction names the
 * current decision it supersedes; offline disables recording.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StandingDecisionTable } from '../StandingDecisionTable';
import { ORG, denied, renderWithClient } from './write-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));

const ROW = {
  id: 'dec-1', learner_ref: 'L-3', kind: 'PROBATION', outcome_code: 'PROB-1',
  rule_version_id: 'r', rule_version_no: 2, calculation_version: 'calc-v3',
  evidence_summary: { calculation_version: 'calc-v3', calculated_value: '1.7', source_ref: 'batch' },
  support_start: '2026-11-01', support_end: '2027-01-30', notice_ref: 'n', appeal_until: '2026-11-20T00:00:00Z',
  appeal_state: 'WINDOW_OPEN', version_no: 1, supersedes_id: null, superseded_by_id: null,
  status: 'CURRENT', decided_at: '2026-11-01T10:00:00Z',
};

function page(actions: { decide: boolean; discontinue: boolean }) {
  api.get.mockImplementation((path: string) =>
    path === '/tertiary/progression-decisions'
      ? Promise.resolve({ data: { data: [ROW], next_cursor: null, actions } })
      : Promise.reject(denied()),
  );
}

describe('US-84.7 standing decision write entry points', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    net.online = true;
  });

  it('shows no write control without a granted capability', async () => {
    page({ decide: false, discontinue: false });
    renderWithClient(<StandingDecisionTable organizationId={ORG} />);
    expect(await screen.findByText('L-3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Record standing decision/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Record discontinuation/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Correct/ })).not.toBeInTheDocument();
  });

  it('keeps discontinuation behind its own capability', async () => {
    page({ decide: true, discontinue: false });
    renderWithClient(<StandingDecisionTable organizationId={ORG} />);
    expect(await screen.findByRole('button', { name: 'Record standing decision' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record discontinuation' })).not.toBeInTheDocument();
  });

  it('opens a correction that supersedes the current version, keyboard only', async () => {
    const user = userEvent.setup();
    page({ decide: true, discontinue: false });
    renderWithClient(<StandingDecisionTable organizationId={ORG} />);
    const correct = await screen.findByRole('button', { name: /Correct probation decision for L-3/ });
    correct.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText(/Correcting version 1 for learner L-3/)).toBeInTheDocument();
    expect(screen.getByText('Decision kind: Probation')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText(/Correcting version 1/)).not.toBeInTheDocument());
  });

  it('disables recording while offline', async () => {
    const user = userEvent.setup();
    net.online = false;
    page({ decide: true, discontinue: true });
    renderWithClient(<StandingDecisionTable organizationId={ORG} />);
    await user.click(await screen.findByRole('button', { name: 'Record standing decision' }));
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
