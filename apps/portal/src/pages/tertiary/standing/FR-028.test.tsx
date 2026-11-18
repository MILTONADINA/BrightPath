/**
 * FR-028 (BP-BLUEPRINT-0594-001): an appeal admits only the permitted exception and
 * reviewer and retains a reasoned notice and an immutable outcome.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import type { StandingAppealRecord, StandingDecision } from '@/lib/api/academic-decisions';
import { StandingDecisionCard } from './StandingDecisionCard';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const DECISION_ID = '22222222-2222-4222-8222-222222222222';
const APPEAL_ID = '33333333-3333-4333-8333-333333333333';

function decision(deadline: string): StandingDecision {
  return {
    id: DECISION_ID, student_id: STUDENT, decision_no: 2, standing_code: 'discontinuation',
    programme_rule_ref: 'REG-7 v1', evidence_ref: 'case-file-9', reason: 'Board decision.',
    notice_issued_at: '2026-10-01T09:00:00.000Z', appeal_deadline: deadline,
    decided_by: 'decider', decided_at: '2026-10-01T09:00:00.000Z',
  };
}

function Harness({ d }: { d: StandingDecision }) {
  const [appeals, setAppeals] = useState<StandingAppealRecord[]>([]);
  return <StandingDecisionCard decision={d} appeals={appeals} online
    onAppealRecorded={(row) => setAppeals((prev) => [row, ...prev])} />;
}

function renderCard(d: StandingDecision) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><Harness d={d} /></QueryClientProvider>);
}

function httpError(status: number, code: string) {
  const error = new AxiosError(code, 'ERR_BAD_RESPONSE');
  error.response = { status, data: { error: { code, message: code } }, statusText: '', headers: {}, config: {} as never };
  return error;
}

describe('FR-028 standing appeal and immutable outcome', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('records a lodged appeal then a reasoned outcome, each under its own intent', async () => {
    post.mockImplementation((url: string, body: Record<string, string>) => {
      if (url.endsWith('/appeals')) {
        return Promise.resolve({ data: {
          id: APPEAL_ID, student_id: STUDENT, decision_id: DECISION_ID, kind: 'filed', appeal_id: null,
          filed_after_deadline: false, deadline_exception_reason: null, outcome: null, reason: null,
          actor_id: 'staff', recorded_at: '2026-10-02T09:00:00.000Z',
        } });
      }
      return Promise.resolve({ data: {
        id: '44444444-4444-4444-8444-444444444444', student_id: STUDENT, decision_id: DECISION_ID,
        kind: 'outcome', appeal_id: APPEAL_ID, filed_after_deadline: false, deadline_exception_reason: null,
        outcome: body.outcome, reason: body.reason, actor_id: 'reviewer', recorded_at: '2026-10-05T09:00:00.000Z',
      } });
    });
    renderCard(decision('2099-01-01T00:00:00.000Z'));

    fireEvent.click(screen.getByRole('button', { name: /record appeal lodged/i }));
    const fileDialog = await screen.findByRole('dialog', { name: /record appeal lodged/i });
    fireEvent.click(within(fileDialog).getByRole('button', { name: /record appeal/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [fileUrl, fileBody, fileConfig] = post.mock.calls[0];
    expect(fileUrl).toBe(`/grades/standing/decisions/${DECISION_ID}/appeals`);
    expect(fileBody).toEqual({ intent_id: fileConfig.headers['Idempotency-Key'] });
    expect(await screen.findByText('Appeal lodged, awaiting outcome')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /record appeal outcome/i }));
    const outcomeDialog = await screen.findByRole('dialog', { name: /record appeal outcome/i });
    fireEvent.click(within(outcomeDialog).getByLabelText(/upheld/i));
    fireEvent.change(within(outcomeDialog).getByLabelText(/outcome reason/i), { target: { value: 'Evidence confirmed.' } });
    fireEvent.click(within(outcomeDialog).getByRole('button', { name: /record outcome/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [outUrl, outBody, outConfig] = post.mock.calls[1];
    expect(outUrl).toBe(`/grades/standing/appeals/${APPEAL_ID}/outcome`);
    expect(outBody).toMatchObject({ outcome: 'upheld', reason: 'Evidence confirmed.' });
    expect(outBody.intent_id).toBe(outConfig.headers['Idempotency-Key']);
    expect(outBody.intent_id).not.toBe(fileBody.intent_id);
    expect(await screen.findByText('Appeal decided: upheld')).toBeTruthy();
    expect(screen.getByText('Evidence confirmed.')).toBeTruthy();
    // The outcome is immutable: no further action is offered.
    expect(screen.queryByRole('button', { name: /record appeal outcome/i })).toBeNull();
  });

  it('requires a recorded exception reason for a late appeal', async () => {
    renderCard(decision('2020-01-01T00:00:00.000Z'));
    fireEvent.click(screen.getByRole('button', { name: /record appeal lodged/i }));
    const dialog = await screen.findByRole('dialog', { name: /record appeal lodged/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /record appeal/i }));
    expect(await within(dialog).findByText(/record the exception reason/i)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();

    post.mockResolvedValue({ data: {
      id: APPEAL_ID, student_id: STUDENT, decision_id: DECISION_ID, kind: 'filed', appeal_id: null,
      filed_after_deadline: true, deadline_exception_reason: 'Hospitalised', outcome: null, reason: null,
      actor_id: 'staff', recorded_at: '2026-10-02T09:00:00.000Z',
    } });
    fireEvent.change(within(dialog).getByLabelText(/deadline exception reason/i), { target: { value: 'Hospitalised' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /record appeal/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ deadline_exception_reason: 'Hospitalised' });
  });

  it('shows the denied state when the reviewer is not permitted (for example the decider)', async () => {
    post.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderCard(decision('2099-01-01T00:00:00.000Z'));
    fireEvent.click(screen.getByRole('button', { name: /record appeal lodged/i }));
    const dialog = await screen.findByRole('dialog', { name: /record appeal lodged/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /record appeal/i }));
    expect(await within(dialog).findByTestId('decision-denied')).toBeTruthy();
  });
});
