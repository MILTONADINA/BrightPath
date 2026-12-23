/**
 * US-91.7 (BP-BLUEPRINT-0616-AC-001): decide competency awards from exact
 * programme rules, never automatically.
 *  - Completing every competency with no award rule in force: eligibility is
 *    "no rule" and nothing is issued.
 *  - With a rule in force an award still needs a recorded human decision;
 *    a replay creates no second; a later correction appends a superseding record.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import CompetencyAwardsPage from './CompetencyAwardsPage';
import {
  ORG,
  PROGRAM,
  RULE_ID,
  STUDENT,
  choose,
  networkLoss,
  renderWithClient,
} from '../competency-attempts/competency-test-fixtures';

const AWARD = {
  id: 'd1000000-0000-4000-8000-000000000001',
  student_id: STUDENT,
  program_id: PROGRAM,
  rule_version_id: RULE_ID,
  decision: 'award',
  evidence_set: ['o1', 'o2', 'o3'],
  reason: 'All required units established',
  decided_by: 'authority-1',
  supersedes: null,
  created_at: '2026-11-10T10:00:00.000Z',
};

let decisions: unknown[] = [];

function serve(eligibility: unknown) {
  mockGet.mockImplementation((url: string) => {
    if (url.endsWith('/awards/eligibility')) return Promise.resolve({ data: eligibility });
    if (url.endsWith('/awards/decisions')) {
      return Promise.resolve({ data: { data: decisions, page: 1, limit: 100, total: decisions.length } });
    }
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function renderPage() {
  return renderWithClient(
    <MemoryRouter initialEntries={[`/tvet/competency-awards?studentId=${STUDENT}&programId=${PROGRAM}`]}>
      <CompetencyAwardsPage />
    </MemoryRouter>,
  );
}

/** No history is read and no empty list is claimed. */
async function expectHistoryNotAvailable() {
  expect(await screen.findByText(/full decision history is not available/i)).toBeInTheDocument();
  expect(screen.queryByText('No award decision has been recorded.')).toBeNull();
  expect(mockGet.mock.calls.filter(([url]) => String(url).endsWith('/awards/decisions'))).toEqual([]);
}

const ELIGIBLE = {
  result: 'eligible',
  ruleVersionId: RULE_ID,
  requiredUnitKeys: ['WELD-01', 'WELD-02', 'WELD-03'],
  unmetUnitKeys: [],
  evidenceOutcomeIds: ['o1', 'o2', 'o3'],
};

describe('US-91.7 awards are decided, never automatic', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    decisions = [];
  });

  it('completing every competency with no award rule shows "no rule" and issues nothing', async () => {
    serve({ result: 'no_rule' });
    renderPage();
    expect(await screen.findByText('No award rule in force')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    await expectHistoryNotAvailable();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('an eligible learner is not awarded until the authority records a decision', async () => {
    serve(ELIGIBLE);
    renderPage();
    expect(await screen.findByText(`Eligible under rule ${RULE_ID.slice(0, 8)}`)).toBeInTheDocument();
    await expectHistoryNotAvailable();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('a recorded decision is replay-safe: a lost response retried creates one decision', async () => {
    const user = userEvent.setup();
    serve(ELIGIBLE);
    mockPost.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: AWARD });
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Record decision' }));
    await choose(user, 'Decision', 'Award');
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: AWARD.reason } });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await user.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const [first, second] = mockPost.mock.calls;
    expect(second[1].intent_id).toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(first[1]).toMatchObject({ rule_version_id: RULE_ID, base_decision_id: null, decision: 'award' });
    expect(await screen.findByText(/Award decision recorded/)).toBeInTheDocument();
  });

  // The history read is not available, so the only base decision the screen can
  // name is one recorded in this session.
  it('a correction appends a record that supersedes the current decision', async () => {
    const user = userEvent.setup();
    serve(ELIGIBLE);
    mockPost.mockResolvedValueOnce({ data: AWARD }).mockResolvedValueOnce({
      data: { ...AWARD, id: 'd2000000-0000-4000-8000-000000000002', decision: 'correct', supersedes: AWARD.id },
    });
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Record decision' }));
    await choose(user, 'Decision', 'Award');
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: AWARD.reason } });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await screen.findByText(/Award decision recorded/);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('Current')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await choose(user, 'Decision', 'Correct');
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Name corrected' } });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1]).toMatchObject({ decision: 'correct', base_decision_id: AWARD.id });
    expect(mockGet.mock.calls.filter(([url]) => String(url).endsWith('/awards/decisions'))).toEqual([]);
  });
});
