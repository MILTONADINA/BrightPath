/**
 * FR-008: standing and probation are reasoned decisions under a selected,
 * approved rule version; no GPA-only shortcut; discontinuation posts to its
 * own route; a refusal naming the missing policy is shown, never success.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StandingDecisionDialog } from '../StandingDecisionDialog';
import { ORG, RULE_ID, denied, refusal, renderWithClient } from './write-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

async function fillManualDecision(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Learner reference/), 'L-001');
  await user.type(await screen.findByLabelText(/Standing rule version id/), RULE_ID);
  await user.type(screen.getByLabelText(/Outcome code/), 'GOOD');
  await user.type(screen.getByLabelText(/Calculation version/), 'calc-v3');
  await user.type(screen.getByLabelText(/Calculated value/), '1.85');
  await user.type(screen.getByLabelText(/Evidence source reference/), 'results-batch-7');
  await user.type(screen.getByLabelText(/^Reason/), 'Rule 4.2 applied to semester results.');
}

describe('FR-008 standing decision form', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockRejectedValue(denied());
  });

  it('records nothing without a selected standing rule (no GPA-only shortcut)', async () => {
    const user = userEvent.setup();
    renderWithClient(
      <StandingDecisionDialog organizationId={ORG} mode="discontinue" open correcting={null} onClose={vi.fn()} />,
    );
    await user.type(screen.getByLabelText(/Learner reference/), 'L-001');
    await user.type(screen.getByLabelText(/Calculated value/), '1.2');
    await user.click(screen.getByRole('button', { name: 'Record discontinuation' }));
    expect(await screen.findByText(/No decision is possible without it/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('posts a discontinuation only to its own route with Idempotency-Key equal to intent_id', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({
      data: {
        id: 'd1', kind: 'DISCONTINUATION', outcome_code: 'GOOD', version_no: 1,
        supersedes_id: null, notice_ref: 'notice-x', appeal_until: '2026-12-01T00:00:00Z',
        support_start: null, support_end: null, replayed: false,
      },
    });
    renderWithClient(
      <StandingDecisionDialog organizationId={ORG} mode="discontinue" open correcting={null} onClose={vi.fn()} />,
    );
    await fillManualDecision(user);
    await user.click(screen.getByRole('button', { name: 'Record discontinuation' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/tertiary/progression-decisions/discontinuations');
    expect(body).toMatchObject({
      organization_id: ORG,
      kind: 'DISCONTINUATION',
      rule_version_id: RULE_ID,
      evidence: { calculation_version: 'calc-v3', calculated_value: '1.85', source_ref: 'results-batch-7' },
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Version 1 recorded/)).toBeInTheDocument();
  });

  it('shows the policy-missing refusal naming the standing rule', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(
      refusal(409, 'TERTIARY.POLICY.MISSING', { policy: 'standing', transition: 'progression.standing' }),
    );
    renderWithClient(
      <StandingDecisionDialog organizationId={ORG} mode="discontinue" open correcting={null} onClose={vi.fn()} />,
    );
    await fillManualDecision(user);
    await user.click(screen.getByRole('button', { name: 'Record discontinuation' }));
    expect(await screen.findByText(/no approved standing rule policy/)).toBeInTheDocument();
    expect(screen.queryByText(/Version 1 recorded/)).not.toBeInTheDocument();
  });
});
