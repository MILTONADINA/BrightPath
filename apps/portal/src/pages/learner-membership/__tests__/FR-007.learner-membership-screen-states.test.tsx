/**
 * FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009): every feature 22 screen has loading, empty,
 * error (with request id), offline (nothing queued), denied, disabled-by-release-profile and
 * conflict states, conveys stage and outcome in text, and exposes screen-reader names.
 *
 * Written by the coder, not yet run (owner order 2026-11-10: tests run after the platform
 * is coded).
 */
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));

import { LearnerProgressionPanel } from '../progression/LearnerProgressionPanel';
import { ProgressionBatchDetailPage } from '../progression/ProgressionBatchDetailPage';
import { ProgressionFailureView } from '../progression/ProgressionStateViews';
import { classifyProgressionError } from '../progression-errors';
import { reentryChecksRefused } from '../progression/reentry-revalidation';
import { TransferSagaDetailPage } from '../transfers/TransferSagaDetailPage';
import { TransferHandoverPacketPage } from '../transfers/TransferHandoverPacketPage';

const LEARNER = '11111111-1111-4111-8111-111111111111';
const BATCH = '22222222-2222-4222-8222-222222222222';
const TRANSFER = '33333333-3333-4333-8333-333333333333';
const fail = (status: number, code: string | null, requestId?: string) => ({
  response: { status, data: code ? { error: { code } } : {}, headers: requestId ? { 'x-request-id': requestId } : {} },
});
const history = (decisions: unknown[] = []) => ({
  data: {
    memberships: [{ id: 'm1', status: 'active', closed_reason: null, effective_from: '2026-01-10', effective_to: null, prior_membership_id: null, origin: null }],
    memberships_complete: true, decisions, next_cursor: null, complete: true, corrections: [], corrections_complete: true,
  },
});

function at(path: string, pattern: string, element: JSX.Element) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={pattern} element={element} /></Routes>
    </MemoryRouter>,
  );
}
const panel = () => at(`/p/${LEARNER}`, '/p/:learnerId', <LearnerProgressionPanel />);

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe('FR-007 learner progression panel states', () => {
  it('loading is announced as a status', () => {
    get.mockReturnValue(new Promise(() => undefined));
    panel();
    expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/Loading the learner's history/);
  });

  it('empty shows "No decisions yet" and the visible no-automatic-decision notice', async () => {
    get.mockResolvedValue(history());
    panel();
    expect(await screen.findByText('No decisions yet')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('A person decides this. Scores, attendance and fees are shown for information only.');
    expect(screen.getByRole('group', { name: /Decision/ })).toBeInTheDocument();
    for (const name of ['Promote', 'Repeat', 'Graduate']) {
      expect(screen.getByRole('radio', { name })).not.toBeChecked();
    }
  });

  it('error shows the request id and offers a retry', async () => {
    get.mockRejectedValue(fail(500, null, 'req-123'));
    panel();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Request ID: req-123');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('offline shows the banner, reads nothing and queues nothing', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    panel();
    expect((await screen.findAllByText(/Nothing is queued or saved on this device/)).length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
  });

  it('denied says so without a retry', async () => {
    get.mockRejectedValue(fail(403, 'PROGRESSION.CAPABILITY.NOT_GRANTED'));
    panel();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('You do not have permission');
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it('disabled by release profile is recognised by code, not by status', async () => {
    get.mockRejectedValue(fail(404, 'RELEASE.OPERATION.DISABLED'));
    panel();
    expect(await screen.findByText('Not enabled for this release')).toBeInTheDocument();
    expect(screen.queryByText('Not found')).toBeNull();
  });

  it('conflict explains that nothing was saved and offers a reload', () => {
    const failure = classifyProgressionError(fail(409, 'PROGRESSION.TRANSITION.CONFLICT', 'req-9'), { mutation: true });
    const reload = vi.fn();
    render(<ProgressionFailureView failure={failure} onRetry={reload} retryLabel="Reload" />);
    expect(screen.getByRole('alert')).toHaveTextContent(/nothing was saved/);
    expect(screen.getByRole('alert')).toHaveTextContent('Request ID: req-9');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });
});

describe('FR-007 batch outcomes and re-entry refusal in text', () => {
  it('an interrupted batch says what was and was not applied and offers resume', async () => {
    get.mockResolvedValue({
      data: {
        id: BATCH, status: 'interrupted', invoices_created: 0,
        counts: { succeeded: 1, failed: 1, not_applied: 1 },
        items: [
          { decision_id: 'd1', item_intent_id: 'i1', effect_id: 'e1', outcome: 'succeeded', outcome_reason: null },
          { decision_id: 'd2', item_intent_id: 'i2', effect_id: null, outcome: 'failed', outcome_reason: 'capacity' },
          { decision_id: 'd3', item_intent_id: 'i3', effect_id: null, outcome: null, outcome_reason: null },
        ],
      },
    });
    at(`/b/${BATCH}`, '/b/:batchId', <ProgressionBatchDetailPage />);
    expect(await screen.findByText(/1 done, 1 needs attention, 1 not run\. Nothing was applied twice\./)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Batch item outcomes' });
    for (const text of ['Done', 'Needs attention', 'Not run', 'The class or group is full']) {
      expect(within(table).getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByText(/No invoices were created/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resume items not run' })).toBeInTheDocument();
  });

  it('a refused re-entry names the refused check and claims no other check passed', () => {
    const failure = classifyProgressionError(fail(409, 'PROGRESSION.CAPACITY.EXCEEDED'), { mutation: true });
    const checks = reentryChecksRefused(failure);
    expect(checks.find((c) => c.key === 'capacity')?.statusText).toBe('Refused');
    expect(checks.filter((c) => c.status === 'passed')).toEqual([]);
  });
});

describe('FR-007 transfer saga and handover packet', () => {
  const saga = (state: string, stages: unknown[], completed = false) => ({
    data: { id: TRANSFER, direction: 'out', state, completed, learner_id: LEARNER, counterpart_ref: 'school-2', created_at: '2026-11-01T00:00:00Z', stages, approved_packet_fields: ['full_name', 'date_of_birth'] },
  });
  const stage = (s: string, outcome: string) => ({ stage: s, outcome, from_state: 'a', to_state: 'b', created_at: '2026-11-01T00:00:00Z' });

  it('shows no completion banner after an issued packet without effective handover and enrolment', async () => {
    get.mockResolvedValue(saga('packet_issued', [stage('source_decision', 'approve'), stage('destination_decision', 'approve'), stage('export', 'issued')]));
    at(`/t/${TRANSFER}`, '/t/:transferId', <TransferSagaDetailPage />);
    expect(await screen.findByText(/Not complete: Handover packet issued/)).toBeInTheDocument();
    expect(screen.queryByText('Transfer complete')).toBeNull();
    const list = screen.getByRole('list', { name: 'Transfer stages' });
    expect(within(list).getByText(/Destination enrolment: Pending/)).toBeInTheDocument();
  });

  it('shows the completion banner only with effective handover and destination enrolment', async () => {
    get.mockResolvedValue(saga('completed', [stage('handover', 'effective'), stage('handover', 'destination_enrolled')], true));
    at(`/t/${TRANSFER}`, '/t/:transferId', <TransferSagaDetailPage />);
    expect(await screen.findByText('Transfer complete')).toBeInTheDocument();
  });

  it('handover packet offers approved fields only, with recipient, basis, expiry and the irreversible warning', async () => {
    get.mockResolvedValue(saga('destination_accepted', [stage('destination_decision', 'approve')]));
    at(`/h/${TRANSFER}`, '/h/:transferId', <TransferHandoverPacketPage />);
    const group = await screen.findByRole('group', { name: /Details to share/ });
    expect(within(group).getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual(['Full name', 'Date of birth']);
    expect(screen.getByLabelText(/Recipient confirmation reference/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Basis reference/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expires at/)).toBeInTheDocument();
    expect(screen.getByText(/Once downloaded they cannot be taken back/)).toBeInTheDocument();
    expect(within(group).queryByRole('checkbox', { name: /fee|balance|health|conduct|guardian|payer/i })).toBeNull();
  });

  it('disabled external transfer is shown as information, not as a fault', async () => {
    get.mockRejectedValue(fail(404, 'RELEASE.OPERATION.DISABLED'));
    at(`/t/${TRANSFER}`, '/t/:transferId', <TransferSagaDetailPage />);
    expect(await screen.findByText('Not enabled for this release')).toBeInTheDocument();
  });
});
