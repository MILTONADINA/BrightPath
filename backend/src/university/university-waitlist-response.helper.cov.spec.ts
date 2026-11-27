import { ErrorCode } from '../common/errors/error-codes';
import { planOfferResponse } from './university-waitlist-response.helper';

const offer = {
  response_intent_id: 'idem-test-1',
  status: 'accepted',
  expires_at: new Date('2026-12-01T00:00:00Z'),
};

describe('planOfferResponse', () => {
  it('refuses the same intent reused for the other decision', () => {
    const plan = planOfferResponse(
      offer as never,
      'idem-test-1',
      'decline',
      new Date('2026-11-01T00:00:00Z'),
    );
    expect(plan).toMatchObject({
      kind: 'refuse',
      code: ErrorCode.TERTIARY_WAITLIST_RESPONSE_INTENT_REUSED,
    });
  });

  it('refuses an offer that is already expired', () => {
    const plan = planOfferResponse(
      { ...offer, response_intent_id: null, status: 'expired' } as never,
      'idem-test-2',
      'accept',
      new Date('2026-11-01T00:00:00Z'),
    );
    expect(plan).toMatchObject({
      kind: 'refuse',
      code: ErrorCode.TERTIARY_WAITLIST_OFFER_EXPIRED,
    });
  });

  it('replays an intent that already expired the offer', () => {
    const plan = planOfferResponse(
      { ...offer, status: 'expired' } as never,
      'idem-test-1',
      'decline',
      new Date('2026-11-01T00:00:00Z'),
    );
    expect(plan).toEqual({ kind: 'replay_expired' });
  });
});
