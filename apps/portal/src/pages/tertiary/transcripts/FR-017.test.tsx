/**
 * FR-017 (BP-BLUEPRINT-0587-001): a permitted purpose and recipient grant authorize
 * delivery only; the record never claims the recipient accepted, recognized or relied on it.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { TranscriptDeliveryDialog } from './TranscriptDeliveryDialog';
import { deliveryClaimText } from './transcript-labels';
import { QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

const SELECTION = {
  id: 's1',
  request_id: QUEUE_ROW.id,
  purpose_code: 'scholarship',
  recipient_id: 'fund-x',
  transcript_type: 'official' as const,
  selected_at: '2026-06-01T00:00:00.000Z',
};

const DELIVERY = {
  id: 'd1',
  request_id: QUEUE_ROW.id,
  purpose_code: 'scholarship',
  recipient_id: 'fund-x',
  delivered_at: '2026-06-02T12:00:00.000Z',
  claim: 'delivery_only' as const,
  outcome_status: 'not_evidenced' as const,
};

describe('FR-017 delivery is not acceptance', () => {
  beforeEach(() => api.post.mockReset());

  it('states delivery only and never received, accepted or relied on', () => {
    const text = deliveryClaimText(DELIVERY);
    expect(text).toContain('This records delivery only.');
    expect(text).toContain('No acceptance or reliance by the recipient is claimed.');
    expect(text).not.toMatch(/\b(received|was accepted|recognized)\b/i);
  });

  it('sends the selected purpose and recipient with no outcome field', async () => {
    api.post.mockResolvedValue({ data: DELIVERY });
    const onRecorded = vi.fn();
    renderWithQuery(
      <TranscriptDeliveryDialog
        open
        requestId={QUEUE_ROW.id}
        selection={SELECTION}
        disabled={false}
        onClose={vi.fn()}
        onRecorded={onRecorded}
      />,
    );
    expect(screen.getByText(/does not say that fund-x received, accepted or relied on/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Delivered at/), { target: { value: '2026-06-02T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record delivery' }));
    await waitFor(() => expect(onRecorded).toHaveBeenCalledWith(DELIVERY));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/grades/transcript-requests/${QUEUE_ROW.id}/deliveries`);
    expect(Object.keys(body).sort()).toEqual(['delivered_at', 'intent_id', 'purpose_code', 'recipient_id']);
    expect(body).toMatchObject({ purpose_code: 'scholarship', recipient_id: 'fund-x' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
