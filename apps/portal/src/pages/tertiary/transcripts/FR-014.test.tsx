/**
 * FR-014 (BP-BLUEPRINT-0586-001): scope and authenticity are independent labels; interim
 * states the exact as-of boundary; final only when the completeness rule is satisfied;
 * pending, appealed and omitted results are labelled; an unofficial view has no seal.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { TranscriptLabelDialog } from './TranscriptLabelDialog';
import { documentView } from './TranscriptRequestCard.helpers';
import { bannerText, showsSeal, typeChipTexts, unofficialProjectionView } from './transcript-labels';
import { ISSUANCE, QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

const LABELS = {
  id: 'l1',
  request_id: QUEUE_ROW.id,
  scope: 'final' as const,
  authenticity: 'unofficial' as const,
  as_of: null,
  completeness_rule_satisfied: true,
  pending_results: ['MAT101'],
  appealed_results: [],
  omitted_results: ['ART110'],
  recorded_at: '2026-06-01T00:00:00.000Z',
};

describe('FR-014 transcript labels', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('keeps the two axes independent and never guesses an unknown axis', () => {
    expect(typeChipTexts('final', 'unofficial')).toEqual({ scope: 'Final', authenticity: 'Unofficial' });
    expect(typeChipTexts(null, null)).toEqual({
      scope: 'Scope not labelled',
      authenticity: 'Authenticity not selected',
    });
  });

  it('shows a seal only for a server-issued official view, never from completeness', () => {
    const unofficialComplete = documentView(LABELS, null)!;
    expect(unofficialComplete.authenticity).toBe('unofficial');
    expect(showsSeal(unofficialComplete)).toBe(false);
    const issued = documentView(LABELS, ISSUANCE as never)!;
    expect(issued.authenticity).toBe('official');
    expect(issued.scope).toBe('final');
    expect(showsSeal(issued)).toBe(true);
  });

  it('labels pending and omitted results and states a missing as-of boundary', () => {
    expect(bannerText(documentView(LABELS, null)!)).toBe(
      'Unofficial - final. 1 result pending, 1 result deliberately omitted.',
    );
    expect(bannerText(unofficialProjectionView(null))).toContain('interim, as-of boundary not stated');
  });

  it('refuses final without the completeness rule and records an unofficial label with the result states', async () => {
    api.post.mockResolvedValue({ data: LABELS });
    const onRecorded = vi.fn();
    renderWithQuery(
      <TranscriptLabelDialog open requestId={QUEUE_ROW.id} disabled={false} onClose={vi.fn()} onRecorded={onRecorded} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Final' }));
    expect(screen.getByText(/needs the issuer completeness rule/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record labels' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('The issuer completeness rule is satisfied'));
    fireEvent.click(screen.getByRole('button', { name: 'Add result' }));
    fireEvent.change(screen.getByLabelText('Course code'), { target: { value: 'MAT101' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record labels' }));
    await waitFor(() => expect(onRecorded).toHaveBeenCalledWith(LABELS));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/grades/transcript-requests/${QUEUE_ROW.id}/labels`);
    expect(body).toMatchObject({
      scope: 'final',
      authenticity: 'unofficial',
      as_of: null,
      completeness_rule_satisfied: true,
      results: [{ course_code: 'MAT101', state: 'pending' }],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('requires the as-of boundary for an interim transcript', () => {
    renderWithQuery(
      <TranscriptLabelDialog open requestId={QUEUE_ROW.id} disabled={false} onClose={vi.fn()} onRecorded={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Interim' }));
    expect(screen.getByRole('button', { name: 'Record labels' })).toBeDisabled();
    expect(screen.getByText(/must state the exact as-of boundary/)).toBeInTheDocument();
  });
});
