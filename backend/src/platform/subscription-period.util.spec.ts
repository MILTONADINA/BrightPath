import { buildReactivationUpdateData } from './subscription-period.util';

describe('buildReactivationUpdateData (R44 — reactivation self-revert)', () => {
  const now = new Date('2026-07-01T00:00:00.000Z');
  const periodEnd = new Date('2026-07-31T00:00:00.000Z');
  const past = new Date('2026-05-01T00:00:00.000Z');
  const future = new Date('2026-08-15T00:00:00.000Z');

  it('resets the billing period when reactivating an EXPIRED active tenant', () => {
    const data = buildReactivationUpdateData(
      'plan-x',
      'active',
      null,
      now,
      periodEnd,
      past,
    );
    // Without this reset the lifecycle cron flips active+period_end<now straight
    // back to past_due within the hour.
    expect(data.current_period_start).toBe(now);
    expect(data.current_period_end).toBe(periodEnd);
    expect(data.status).toBe('active');
    expect(data.plan_id).toBe('plan-x');
  });

  it('resets the period when the tenant has NO existing period', () => {
    const data = buildReactivationUpdateData(
      'plan-x',
      'active',
      null,
      now,
      periodEnd,
      null,
    );
    expect(data.current_period_end).toBe(periodEnd);
  });

  it('does NOT shorten a still-valid future period on a mid-cycle plan change', () => {
    const data = buildReactivationUpdateData(
      'plan-y',
      'active',
      null,
      now,
      periodEnd,
      future,
    );
    expect(data.current_period_start).toBeUndefined();
    expect(data.current_period_end).toBeUndefined();
  });

  it('does NOT reset the period for a non-active status (trial driven by trial_ends_at)', () => {
    const data = buildReactivationUpdateData(
      'plan-z',
      'trial',
      periodEnd,
      now,
      periodEnd,
      past,
    );
    expect(data.current_period_end).toBeUndefined();
    expect(data.trial_ends_at).toBe(periodEnd);
  });
});
