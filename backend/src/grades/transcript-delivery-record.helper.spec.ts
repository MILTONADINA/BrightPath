import {
  buildTranscriptDeliveryRecord,
  type TranscriptDeliveryInput,
} from './transcript-delivery-record.helper';

/**
 * FR-017 (BP-BLUEPRINT-0587-001): delivery is not acceptance. Each test names
 * the behaviour a reviewer would check against the spec, not the implementation.
 */
describe('FR-017 delivery-only claim semantics', () => {
  const base: TranscriptDeliveryInput = {
    request_id: 'req-1',
    purpose_code: 'scholarship',
    recipient_id: 'rec-1',
    delivered_at: '2026-11-10T09:00:00.000Z',
  };

  it('FR-017 records delivery with a delivery-only claim and no acceptance claim', () => {
    const record = buildTranscriptDeliveryRecord(base);

    expect(record.claim).toBe('delivery_only');
    expect(record.delivery).toEqual({
      status: 'delivered',
      delivered_at: '2026-11-10T09:00:00.000Z',
    });
    expect(record.outcome).toEqual({ status: 'not_evidenced' });
  });

  it('FR-017 never asserts acceptance, recognition or reliance in the serialised record', () => {
    const serialised = JSON.stringify(buildTranscriptDeliveryRecord(base));

    expect(serialised).not.toMatch(/accepted|recogni[sz]ed|relied/i);
  });

  it('FR-017 reports acceptance only when authentic outcome evidence is supplied', () => {
    const record = buildTranscriptDeliveryRecord({
      ...base,
      outcome: {
        evidence_id: 'ev-9',
        source: 'verified_callback',
        observed_at: '2026-11-12T10:00:00.000Z',
      },
    });

    expect(record.outcome).toEqual({
      status: 'evidenced',
      evidence_id: 'ev-9',
      observed_at: '2026-11-12T10:00:00.000Z',
    });
    // Outcome evidence never changes the delivery itself.
    expect(record.delivery.status).toBe('delivered');
    expect(record.claim).toBe('delivery_only');
  });

  it('FR-017 refuses a delivery record without a recipient or purpose', () => {
    expect(() =>
      buildTranscriptDeliveryRecord({ ...base, recipient_id: '   ' }),
    ).toThrow('TRANSCRIPT.DELIVERY.INVALID: recipient_id is required');
    expect(() =>
      buildTranscriptDeliveryRecord({ ...base, purpose_code: '' }),
    ).toThrow('TRANSCRIPT.DELIVERY.INVALID: purpose_code is required');
  });
});
