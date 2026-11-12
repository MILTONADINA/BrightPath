import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { backendApi } from '@/lib/api/backendApi';
import RecognitionReviewPanel from '@/pages/activities/RecognitionReviewPanel';
import type { ActivityOperationId } from '@/pages/activities/activitiesApi';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const RESULT = '11111111-1111-4111-8111-111111111111';
const RECOGNITION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const current = {
  consent_state: 'CURRENT' as const,
  audience: 'school_community',
  read_at: '2026-11-12T08:00:00Z',
};
const all = new Set<ActivityOperationId>(['ACTIVITY_RECOGNITION_PUBLISH', 'ACTIVITY_RECOGNITION_WITHDRAW']);

describe('US-03.5 recognition review screen', () => {
  beforeEach(() => {
    vi.mocked(backendApi.post).mockReset();
  });

  it('US-03.5: while the operations are disabled the result stays private and no publish or withdraw control renders', () => {
    render(<RecognitionReviewPanel resultId={RESULT} />);

    expect(screen.getByText('Recognition withheld')).toBeTruthy();
    expect(screen.getByText(/Review facts are unavailable/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /publish|withdraw/i })).toBeNull();
  });

  it('US-03.5: the publish control needs a review read that shows current consent, even when the operation is enabled', async () => {
    render(
      <RecognitionReviewPanel
        resultId={RESULT}
        enabledOperations={all}
        loadReviewFacts={() => Promise.resolve({ ...current, consent_state: 'REVOKED' as const })}
      />,
    );
    expect(await screen.findByText('Consent revoked')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish recognition' })).toBeNull();
  });

  it('US-03.5: consent revoked between review and publication shows the blocking "consent changed since review" error', async () => {
    vi.mocked(backendApi.post).mockRejectedValue({
      response: { status: 422, data: { error: { code: 'ACTIVITY.PUBLICATION.CONSENT_REVOKED' } } },
    });
    render(
      <RecognitionReviewPanel resultId={RESULT} enabledOperations={all} loadReviewFacts={() => Promise.resolve(current)} />,
    );

    expect(await screen.findByText('Consent current')).toBeTruthy();
    expect(screen.getByText('Audience: school_community')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Publish recognition' }));

    expect(await screen.findByText('Consent changed since review')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish recognition' })).toBeNull();
    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0] as unknown as [
      string,
      { audience: string; intent_id: string },
      { headers: Record<string, string> },
    ];
    expect(path).toBe(`/activities/results/${RESULT}/recognitions`);
    expect(body).toEqual({ audience: 'school_community', intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('US-03.5: withdrawing a published recognition requires a reason and leaves the result untouched', async () => {
    vi.mocked(backendApi.post).mockResolvedValue({ data: { recognition_id: RECOGNITION, state: 'WITHDRAWN' } } as never);
    render(
      <RecognitionReviewPanel
        resultId={RESULT}
        recognitionId={RECOGNITION}
        recognitionState="PUBLISHED"
        enabledOperations={all}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw recognition' }));
    const confirm = screen.getByRole('button', { name: 'Withdraw' });
    expect(confirm).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText(/Reason for withdrawal/), { target: { value: 'Family request' } });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));

    await waitFor(() => expect(screen.getByText('Recognition withdrawn')).toBeTruthy());
    expect(vi.mocked(backendApi.post).mock.calls[0][0]).toBe(`/activities/recognitions/${RECOGNITION}/withdraw`);
    expect(vi.mocked(backendApi.post).mock.calls[0][1]).toMatchObject({ reason: 'Family request' });
    expect(vi.mocked(backendApi.post).mock.calls.some(([path]) => String(path).includes('/corrections'))).toBe(false);
  });
});
