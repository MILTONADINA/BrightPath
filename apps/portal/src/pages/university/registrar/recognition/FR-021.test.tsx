/**
 * FR-021 (BP-BLUEPRINT-0589-001): recognition is a versioned award projection under an
 * approved rule; a GPA never triggers it and publication goes only to the authorized
 * audience. The panel lists projections and shows every non-published one as withheld.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { RecognitionPanel } from './RecognitionPanel';

const STUDENT = '11111111-1111-4111-8111-111111111111';

function httpError(status: number, code: string) {
  const error = new AxiosError(code, 'ERR_BAD_RESPONSE');
  error.response = { status, data: { error: { code, message: code } }, statusText: '', headers: {}, config: {} as never };
  return error;
}

function projection(id: string, over: Record<string, unknown>) {
  return {
    id, student_id: STUDENT, award_code: 'first_class', projection_no: 1, rule_version_no: 2,
    decision_id: '99999999-9999-4999-8999-999999999999', outcome: 'withheld', withheld_reason: null,
    audience: 'issuer_transcript', published: false, created_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><RecognitionPanel /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText(/learner id/i), { target: { value: STUDENT } });
  fireEvent.click(screen.getByRole('button', { name: /show decisions/i }));
}

describe('FR-021 award projections', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('publishes only a recognised, server-published projection; everything else is withheld with a reason', async () => {
    get.mockResolvedValue({ data: [
      projection('a0000000-0000-4000-8000-000000000001', { outcome: 'recognised', published: true, award_code: 'first_class' }),
      projection('a0000000-0000-4000-8000-000000000002', { award_code: 'deans_award', withheld_reason: 'consent_not_granted' }),
      // Inconsistent row: published flag without a recognised outcome stays withheld.
      projection('a0000000-0000-4000-8000-000000000003', { award_code: 'prize', published: true, outcome: 'withheld', withheld_reason: 'no_approved_award' }),
    ] });
    renderPanel();
    const published = await screen.findByTestId('award-projection-a0000000-0000-4000-8000-000000000001');
    expect(within(published).getByText('Published')).toBeTruthy();
    expect(within(published).getByText('issuer_transcript')).toBeTruthy();

    const consent = screen.getByTestId('award-projection-a0000000-0000-4000-8000-000000000002');
    expect(within(consent).getByText('Withheld')).toBeTruthy();
    expect(within(consent).getByText(/consent to disclose is not granted/i)).toBeTruthy();
    expect(within(consent).getByText('None')).toBeTruthy();

    const inconsistent = screen.getByTestId('award-projection-a0000000-0000-4000-8000-000000000003');
    expect(within(inconsistent).getByText('Withheld')).toBeTruthy();
    expect(within(inconsistent).queryByText('Published')).toBeNull();
    expect(get).toHaveBeenCalledWith(`/grades/students/${STUDENT}/award-projections`);
  });

  it('evaluates a projection through the backend under one idempotent intent', async () => {
    get.mockRejectedValue(httpError(404, 'AWARD.PROJECTION.NONE'));
    post.mockResolvedValue({ data: projection('a0000000-0000-4000-8000-000000000004', { withheld_reason: 'no_approved_award' }) });
    renderPanel();
    expect(await screen.findByText('No award projections')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /evaluate award projection/i }));
    const dialog = await screen.findByRole('dialog', { name: /evaluate award projection/i });
    fireEvent.change(within(dialog).getByLabelText(/award code/i), { target: { value: 'first_class' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^evaluate$/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/grades/award-projections');
    expect(body).toMatchObject({ student_id: STUDENT, award_code: 'first_class' });
    expect(Object.keys(body)).not.toContain('gpa');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows the refusal when no versioned award rule exists', async () => {
    get.mockRejectedValue(httpError(404, 'AWARD.PROJECTION.NONE'));
    post.mockRejectedValue(httpError(422, 'AWARD.RULE.NOT_CONFIGURED'));
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: /evaluate award projection/i }));
    const dialog = await screen.findByRole('dialog', { name: /evaluate award projection/i });
    fireEvent.change(within(dialog).getByLabelText(/award code/i), { target: { value: 'first_class' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^evaluate$/i }));
    const notice = await within(dialog).findByTestId('decision-invalid');
    expect(notice.textContent).toContain('AWARD.RULE.NOT_CONFIGURED');
  });
});
