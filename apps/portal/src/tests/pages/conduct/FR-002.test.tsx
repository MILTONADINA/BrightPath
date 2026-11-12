/**
 * FR-002 / US-60.2 (portal): a protective measure can be independently
 * reviewed (continue, extend or end) from the case panel. The request goes
 * through the backend client with one stable Idempotency-Key, an ended measure
 * offers no review action, and backend refusal codes show as plain text.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { classifyConductError } from '@/pages/conduct/conduct-error';
import { GATE_CODE_TEXT } from '@/pages/conduct/conduct-copy';

const mockPost = vi.fn();
const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

import { recordProtectiveMeasureReview } from '@/lib/api/disciplinary/conduct-measure-review';
import { ProtectiveMeasurePanel } from '@/pages/conduct/ProtectiveMeasurePanel';

const INCIDENT = '44444444-4444-4444-8444-444444444444';
const MEASURE = '55555555-5555-4555-8555-555555555555';

function measure(status: string, id = MEASURE) {
  return {
    id,
    action: 'temporary_seat_change',
    safety_authority_id: 'authority-1',
    created_at: '2026-11-10T08:00:00.000Z',
    review_by: '2026-11-11T08:00:00.000Z',
    expires_at: '2026-11-20T08:00:00.000Z',
    status,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProtectiveMeasurePanel incidentId={INCIDENT} enabled />
    </QueryClientProvider>,
  );
}

describe('FR-002 independent review (portal)', () => {
  beforeEach(() => {
    mockPost.mockReset();
    mockGet.mockReset();
  });

  it('FR-002: posts the review to the backend with the intent as Idempotency-Key', async () => {
    mockPost.mockResolvedValue({ data: { id: 'rev-1', replayed: false } });
    await recordProtectiveMeasureReview(MEASURE, {
      intent_id: 'intent-1',
      decision: 'end',
      reason_code: 'risk_resolved',
    });
    expect(mockPost).toHaveBeenCalledWith(
      `/disciplinary/protective-measures/${MEASURE}/review`,
      { intent_id: 'intent-1', decision: 'end', reason_code: 'risk_resolved' },
      { headers: { 'Idempotency-Key': 'intent-1' } },
    );
  });

  it('US-60.2: an overdue measure offers the review action; an ended one does not', async () => {
    mockGet.mockResolvedValue({
      data: [measure('review_overdue'), measure('ended', '66666666-6666-4666-8666-666666666666')],
    });
    renderPanel();
    const buttons = await screen.findAllByRole('button', { name: 'Record independent review' });
    expect(buttons).toHaveLength(1);
    expect(screen.getByText('Status: Ended after independent review')).toBeTruthy();
  });

  it('US-60.2: opening the dialog shows the independence note and keeps submit off until a reason is chosen', async () => {
    mockGet.mockResolvedValue({ data: [measure('review_overdue')] });
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Record independent review' }));
    expect(await screen.findByText(/Only a person who did not record or authorise/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Record review' }) as HTMLButtonElement).disabled).toBe(true);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('FR-002: a conflicted reviewer sees a plain refusal, not a generic error', () => {
    const info = classifyConductError({
      response: { status: 403, data: { code: 'CONDUCT.MEASURE_REVIEW.CONFLICTED' } },
    });
    expect(info.kind).toBe('gate');
    expect(info.gateText).toBe(GATE_CODE_TEXT['CONDUCT.MEASURE_REVIEW.CONFLICTED']);
  });

  it('FR-002: a cross-school 404 renders as denied without confirming the measure exists', () => {
    expect(classifyConductError({ response: { status: 404, data: {} } }).kind).toBe('denied');
  });
});
