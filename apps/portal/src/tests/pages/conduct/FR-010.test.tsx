/**
 * FR-010 (BP-BLUEPRINT-0743-001): finalizing a finding is refused until
 * accessible notice, a meaningful response opportunity and an authorised
 * advocate are evidenced, or an approved exception is recorded.
 *
 * Portal side: the readiness rule keeps Finalize off (deny by default), the
 * backend refusal code is shown as plain text, and the finalize request carries
 * one stable Idempotency-Key per attempt.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { HearingFairProcessStatus, HearingReceipt } from '@/lib/api/disciplinary/conduct';
import { evaluateFairProcess } from '@/pages/conduct/fair-process';
import { classifyConductError } from '@/pages/conduct/conduct-error';
import { FINALIZE_BLOCKED } from '@/pages/conduct/conduct-copy';

const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...args: unknown[]) => mockPost(...args), get: vi.fn() },
}));

import { FinalizeHearingPanel } from '@/pages/conduct/FinalizeHearingPanel';

const HEARING_ID = '33333333-3333-4333-8333-333333333333';

function r(partial: Partial<HearingReceipt>): HearingReceipt {
  return {
    id: crypto.randomUUID(),
    receipt_kind: 'notice_delivered',
    party_role: null,
    accessible: false,
    delivered_on: null,
    created_at: '2026-11-01T08:00:00.000Z',
    ...partial,
  };
}

function s(receipts: HearingReceipt[], extra: Partial<HearingFairProcessStatus> = {}): HearingFairProcessStatus {
  return {
    hearing_id: HEARING_ID,
    hearing_date: '2026-11-20',
    is_final: false,
    receipts,
    approved_exception_id: null,
    allegations_total: 0,
    allegations_decided: 0,
    ...extra,
  };
}

const NOTICE = r({ accessible: true, delivered_on: '2026-11-19' });
const LATE_NOTICE = r({ accessible: true, delivered_on: '2026-11-21' });
const LEARNER = r({ receipt_kind: 'participant_present', party_role: 'learner' });
const ADVOCATE = r({ receipt_kind: 'participant_present', party_role: 'advocate' });

describe('FR-010 fair-process readiness rule', () => {
  it('is never ready when the status is unknown', () => {
    expect(evaluateFairProcess(null).ready).toBe(false);
  });

  it('refuses without accessible notice', () => {
    const result = evaluateFairProcess(s([LEARNER, ADVOCATE]));
    expect(result.ready).toBe(false);
    expect(result.reason).toBe(FINALIZE_BLOCKED.notice);
  });

  it('does not count notice delivered after the hearing day', () => {
    const result = evaluateFairProcess(s([LATE_NOTICE, LEARNER, ADVOCATE]));
    expect(result.ready).toBe(false);
    expect(result.reason).toBe(FINALIZE_BLOCKED.notice);
  });

  it('refuses without a meaningful response opportunity', () => {
    expect(evaluateFairProcess(s([NOTICE, ADVOCATE])).reason).toBe(FINALIZE_BLOCKED.response);
  });

  it('refuses without an authorised advocate', () => {
    expect(evaluateFairProcess(s([NOTICE, LEARNER])).reason).toBe(FINALIZE_BLOCKED.advocate);
  });

  it('a guardian present does not stand in for the advocate', () => {
    const guardian = r({ receipt_kind: 'participant_present', party_role: 'guardian' });
    expect(evaluateFairProcess(s([NOTICE, LEARNER, guardian])).ready).toBe(false);
  });

  it('is ready when notice, response and advocate are evidenced', () => {
    expect(evaluateFairProcess(s([NOTICE, LEARNER, ADVOCATE])).ready).toBe(true);
  });

  it('is ready on an approved exception, but an exception never waives a required accommodation', () => {
    expect(evaluateFairProcess(s([], { approved_exception_id: 'exc-9' })).ready).toBe(true);
    const required = r({ receipt_kind: 'accommodation_required' });
    const result = evaluateFairProcess(s([required], { approved_exception_id: 'exc-9' }));
    expect(result.ready).toBe(false);
    expect(result.reason).toBe(FINALIZE_BLOCKED.accommodation);
  });

  it('treats a blank exception id as no exception', () => {
    expect(evaluateFairProcess(s([], { approved_exception_id: '   ' })).ready).toBe(false);
  });
});

describe('FR-010 backend refusal is shown, never bypassed', () => {
  beforeEach(() => { mockPost.mockReset(); });

  it('maps backend gate codes to plain sentences and discriminates by code', () => {
    const notice = classifyConductError({ response: { status: 422, data: { code: 'NOTICE_MISSING' } } });
    expect(notice.kind).toBe('gate');
    expect(notice.gateText).toBe(FINALIZE_BLOCKED.notice);
    const nested = classifyConductError({
      response: { status: 422, data: { error: { code: 'ADVOCATE_UNAVAILABLE' } } },
    });
    expect(nested.gateText).toBe(FINALIZE_BLOCKED.advocate);
    expect(classifyConductError({ response: { status: 404, data: {} } }).kind).toBe('denied');
  });

  function renderPanel(status: HearingFairProcessStatus) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <FinalizeHearingPanel hearingId={HEARING_ID} readiness={evaluateFairProcess(status)} isOnline />
      </QueryClientProvider>,
    );
  }

  it('sends no request while the fair-process condition is missing', () => {
    renderPanel(s([NOTICE, LEARNER]));
    const button = screen.getByRole('button', { name: 'Finalize hearing' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows the backend NOTICE_MISSING refusal and reuses one Idempotency-Key on retry', async () => {
    mockPost.mockRejectedValue({ response: { status: 422, data: { code: 'NOTICE_MISSING' } } });
    renderPanel(s([NOTICE, LEARNER, ADVOCATE]));
    fireEvent.click(screen.getByRole('button', { name: 'Finalize hearing' }));
    fireEvent.change(screen.getByLabelText(/Hearing decision/), { target: { value: 'not substantiated' } });
    fireEvent.change(screen.getByLabelText(/Reasons/), { target: { value: 'Evidence did not meet the standard.' } });
    const submit = screen.getAllByRole('button', { name: 'Finalize hearing' }).slice(-1)[0]!;
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent(FINALIZE_BLOCKED.notice);
    fireEvent.click(submit);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('alert')).toHaveTextContent(FINALIZE_BLOCKED.notice);
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/disciplinary/hearings/${HEARING_ID}/outcome`);
    expect(body).toEqual({ decision: 'not substantiated', notes: 'Evidence did not meet the standard.' });
    const key = (config as { headers: Record<string, string> }).headers['Idempotency-Key'];
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect((mockPost.mock.calls[1][2] as { headers: Record<string, string> }).headers['Idempotency-Key']).toBe(key);
  });
});
