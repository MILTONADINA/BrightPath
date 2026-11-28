/**
 * FR-013 (BP-BLUEPRINT-0616-001): an award requires a recorded decision by an
 * authorized human with the rule version and evidence set; correction or
 * withdrawal appends a superseding record; certificate issuance is separate.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn(), post: (...args: unknown[]) => mockPost(...args) },
}));

import { RecordAwardDecisionDialog } from './RecordAwardDecisionDialog';
import { AwardDecisionHistory } from './AwardDecisionHistory';
import { latestDecisionId } from './AwardDecisionHistory.helpers';
import type { CompetencyAwardDecision } from '../competency-attempts/competency-contract';
import {
  ORG,
  PROGRAM,
  RULE_ID,
  STUDENT,
  choose,
  networkLoss,
  openSelect,
  refusal,
  renderWithClient,
} from '../competency-attempts/competency-test-fixtures';

const ELIGIBLE = {
  result: 'eligible' as const,
  ruleVersionId: RULE_ID,
  requiredUnitKeys: ['WELD-01'],
  unmetUnitKeys: [],
  evidenceOutcomeIds: ['o1', 'o2'],
};

function decision(id: string, kind: CompetencyAwardDecision['decision'], at: string, supersedes: string | null) {
  return {
    id,
    student_id: STUDENT,
    program_id: PROGRAM,
    rule_version_id: RULE_ID,
    decision: kind,
    evidence_set: ['o1', 'o2'],
    reason: `${kind} reason`,
    decided_by: 'staff-1',
    supersedes,
    created_at: at,
  } satisfies CompetencyAwardDecision;
}

function renderDialog(props: Partial<Parameters<typeof RecordAwardDecisionDialog>[0]> = {}) {
  const onReload = vi.fn();
  renderWithClient(
    <RecordAwardDecisionDialog
      open
      onClose={() => {}}
      organizationId={ORG}
      studentId={STUDENT}
      programId={PROGRAM}
      eligibility={ELIGIBLE}
      baseDecisionId={null}
      historyKnown
      onRecorded={() => {}}
      onReload={onReload}
      {...props}
    />,
  );
  return { onReload };
}

async function fill(user: ReturnType<typeof userEvent.setup>, kind = 'Award') {
  await choose(user, 'Decision', kind);
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'All units established' } });
}

describe('FR-013 award decisions', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('records a decision with rule version, reason, base decision and a reused intent key', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: decision('d1', 'award', '2026-11-10T00:00:00Z', null) });
    renderDialog();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/tvet/students/${STUDENT}/awards/decisions`);
    expect(body).toEqual({
      organization_id: ORG,
      intent_id: body.intent_id,
      program_id: PROGRAM,
      rule_version_id: RULE_ID,
      decision: 'award',
      reason: 'All units established',
      base_decision_id: null,
    });
    expect(body).not.toHaveProperty('evidence_set');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('requires a reason and a decision before sending', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByText('A decision needs a reason.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('retries a lost response with the same intent_id (no second decision)', async () => {
    const user = userEvent.setup();
    mockPost
      .mockRejectedValueOnce(networkLoss())
      .mockResolvedValueOnce({ data: decision('d1', 'award', '2026-11-10T00:00:00Z', null) });
    renderDialog();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await user.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('turns a stale base into the conflict state with a reload action', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(409, 'COMPETENCY.DECISION_STALE_BASE'));
    const { onReload } = renderDialog();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await user.click(await screen.findByRole('button', { name: 'Reload' }));
    expect(onReload).toHaveBeenCalled();
  });

  it('offers withdraw/correct only when a prior decision exists', async () => {
    const user = userEvent.setup();
    renderDialog();
    await openSelect(user, 'Decision');
    expect(screen.getByRole('option', { name: 'Withdraw' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('option', { name: 'Correct' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('sends the newest decision as the base of a correction', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: decision('d2', 'correct', '2026-11-11T00:00:00Z', 'd1') });
    renderDialog({ baseDecisionId: 'd1' });
    await fill(user, 'Correct');
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][1].base_decision_id).toBe('d1');
  });

  it('history keeps superseded decisions visible and marks the current one', () => {
    const rows = [
      decision('d1aaaaaa-x', 'award', '2026-11-10T00:00:00Z', null),
      decision('d2bbbbbb-y', 'withdraw', '2026-11-11T00:00:00Z', 'd1aaaaaa-x'),
    ];
    expect(latestDecisionId(rows)).toBe('d2bbbbbb-y');
    render(<AwardDecisionHistory decisions={rows} isPending={false} partial={false} />);
    expect(screen.getByText('Award')).toBeInTheDocument();
    expect(screen.getByText('Withdraw')).toBeInTheDocument();
    expect(screen.getByText('Superseded by d2bbbbbb')).toBeInTheDocument();
    expect(screen.getByText('Current')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit|delete/i })).toBeNull();
  });

  it('never offers certificate issuance', () => {
    renderDialog();
    expect(screen.queryByRole('button', { name: /certificate|issue/i })).toBeNull();
  });
});
