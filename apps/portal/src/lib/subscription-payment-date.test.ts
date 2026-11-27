import { describe, expect, it } from 'vitest';
import { subscriptionSettlementTimestamp } from './subscription-payment-date';

describe('subscriptionSettlementTimestamp', () => {
  it('prefers the authoritative processed_at settlement instant over created_at', () => {
    expect(
      subscriptionSettlementTimestamp({
        processed_at: '2026-03-02T10:00:00.000Z',
        created_at: '2026-03-01T09:00:00.000Z',
      }),
    ).toBe('2026-03-02T10:00:00.000Z');
  });

  it('falls back to created_at only when processed_at is absent or null, and yields null when neither exists', () => {
    expect(
      subscriptionSettlementTimestamp({ processed_at: null, created_at: '2026-03-01T09:00:00.000Z' }),
    ).toBe('2026-03-01T09:00:00.000Z');
    expect(subscriptionSettlementTimestamp({})).toBeNull();
    expect(subscriptionSettlementTimestamp({ processed_at: null, created_at: null })).toBeNull();
  });
});
