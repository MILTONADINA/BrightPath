/**
 * FR-023 (BP-BLUEPRINT-0590-001): academic standing is a separate, reasoned, appealable,
 * versioned decision by an authorized actor with policy, evidence, notice and appeal.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import AcademicStanding from '@/pages/tertiary/AcademicStanding';

const STUDENT = '11111111-1111-4111-8111-111111111111';

function httpError(status: number, code: string) {
  const error = new AxiosError(code, 'ERR_BAD_RESPONSE');
  error.response = { status, data: { error: { code, message: code } }, statusText: '', headers: {}, config: {} as never };
  return error;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><AcademicStanding /></QueryClientProvider>);
}

async function chooseLearner() {
  fireEvent.change(screen.getByLabelText(/learner id/i), { target: { value: STUDENT } });
  fireEvent.click(screen.getByRole('button', { name: /show decisions/i }));
}

async function fillDecision(dialog: HTMLElement, notice: string, deadline: string) {
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: /decided standing/i }));
  fireEvent.click(await screen.findByRole('option', { name: 'Probation' }));
  fireEvent.change(within(dialog).getByLabelText(/programme rule/i), { target: { value: 'BSC-REG-4.2 v3' } });
  fireEvent.change(within(dialog).getByLabelText(/evidence reference/i), { target: { value: 'board-minutes-2026-11' } });
  fireEvent.change(within(dialog).getByLabelText(/^reason/i), { target: { value: 'Two failed core modules after support.' } });
  fireEvent.change(within(dialog).getByLabelText(/notice issued at/i), { target: { value: notice } });
  fireEvent.change(within(dialog).getByLabelText(/appeal deadline/i), { target: { value: deadline } });
}

describe('FR-023 standing decision page', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockRejectedValue(httpError(404, 'STANDING.DECISION.NONE'));
  });

  it('shows the empty state when no decision exists (never inferred from a GPA)', async () => {
    renderPage();
    await chooseLearner();
    expect(await screen.findByText('No standing decision')).toBeTruthy();
    expect(get).toHaveBeenCalledWith(`/grades/students/${STUDENT}/standing`);
  });

  it('records a reasoned decision with evidence, notice and appeal deadline under one intent', async () => {
    post.mockImplementation((_url: string, body: Record<string, string>) => Promise.resolve({
      data: {
        id: '22222222-2222-4222-8222-222222222222', student_id: STUDENT, decision_no: 1,
        standing_code: body.standing_code, programme_rule_ref: body.programme_rule_ref,
        evidence_ref: body.evidence_ref, reason: body.reason, notice_issued_at: body.notice_issued_at,
        appeal_deadline: body.appeal_deadline, decided_by: 'u1', decided_at: '2026-11-01T10:00:00.000Z',
      },
    }));
    renderPage();
    await chooseLearner();
    fireEvent.click(await screen.findByRole('button', { name: /record standing decision/i }));
    const dialog = await screen.findByRole('dialog', { name: /record standing decision/i });
    await fillDecision(dialog, '2026-11-01T09:00', '2099-12-01T09:00');
    fireEvent.click(within(dialog).getByRole('button', { name: /record decision/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/grades/standing/decisions');
    expect(body).toMatchObject({
      student_id: STUDENT, standing_code: 'probation', programme_rule_ref: 'BSC-REG-4.2 v3',
      evidence_ref: 'board-minutes-2026-11', reason: 'Two failed core modules after support.',
    });
    expect(Object.keys(body)).not.toContain('gpa');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);

    const card = await screen.findByTestId('standing-decision-22222222-2222-4222-8222-222222222222');
    expect(within(card).getByText('Probation')).toBeTruthy();
    expect(within(card).getByText('Two failed core modules after support.')).toBeTruthy();
    expect(within(card).getByText('board-minutes-2026-11')).toBeTruthy();
    expect(within(card).getByText('No appeal recorded')).toBeTruthy();
  });

  it('refuses an appeal deadline that is not after the notice and sends nothing', async () => {
    renderPage();
    await chooseLearner();
    fireEvent.click(await screen.findByRole('button', { name: /record standing decision/i }));
    const dialog = await screen.findByRole('dialog', { name: /record standing decision/i });
    await fillDecision(dialog, '2026-11-10T09:00', '2026-11-01T09:00');
    fireEvent.click(within(dialog).getByRole('button', { name: /record decision/i }));
    expect(await within(dialog).findByText('The appeal deadline must be after the notice.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
