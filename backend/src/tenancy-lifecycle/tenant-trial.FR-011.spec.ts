/**
 * Feature 36 FR-011 (BP-SAAS-TRIAL-001, BP-SAAS-TRIAL-AC-001): a trial comes
 * only from approved start/end/entitlement/conversion terms; duplicate or
 * replayed start, prior eligibility, clock skew, cancellation and expiry never
 * extend or silently convert it.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { TenantTrialService, trialStateAt } from './tenant-trial.service';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  makeOfferDb,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

const trialOffer = () => offerRow({ trial_days: 14, trial_conversion: 'none' });
const DAY = 24 * 60 * 60 * 1000;

describe('FR-011 approved trial terms, never extended or converted', () => {
  it('BP-SAAS-TRIAL-001 FR-011: starts a trial whose window is computed from the server clock and the approved length', async () => {
    const offer = trialOffer();
    const db = makeOfferDb([offer]);
    const trial = await new TenantTrialService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    ).start(TENANT_A, AUTHOR, presented(offer), NOW);
    expect(trial.starts_at).toEqual(NOW);
    expect(trial.ends_at.getTime() - NOW.getTime()).toBe(14 * DAY);
    expect(trial.conversion).toBe('none');
    expect(db.audits[0]).toMatchObject({ action: 'SAAS_TRIAL_START' });
  });

  it('BP-SAAS-TRIAL-001 FR-011: a duplicate or replayed start returns the same trial and never moves its end', async () => {
    const offer = trialOffer();
    const db = makeOfferDb([offer]);
    const svc = new TenantTrialService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    );
    const first = await svc.start(TENANT_A, AUTHOR, presented(offer), NOW);
    const later = new Date(NOW.getTime() + 5 * DAY);
    const replay = await svc.start(TENANT_A, AUTHOR, presented(offer), later);
    expect(replay.id).toBe(first.id);
    expect(replay.ends_at).toEqual(first.ends_at);
    expect(db.trials).toHaveLength(1);
  });

  it('BP-SAAS-TRIAL-001 FR-011: a tenant that already had a trial is not eligible for another', async () => {
    const offer = trialOffer();
    const db = makeOfferDb([offer]);
    const svc = new TenantTrialService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    );
    await svc.start(TENANT_A, AUTHOR, presented(offer, 't-1'), NOW);
    const afterExpiry = new Date(NOW.getTime() + 30 * DAY);
    await expect(
      svc.start(TENANT_A, AUTHOR, presented(offer, 't-2'), afterExpiry),
    ).rejects.toMatchObject({
      code: ErrorCode.TRIAL_NOT_ELIGIBLE,
      details: { state: 'expired' },
    });
  });

  it('BP-SAAS-TRIAL-001 FR-011: expiry never converts and cancellation never extends', () => {
    const ends = new Date(NOW.getTime() + 14 * DAY);
    expect(
      trialStateAt(
        { state: 'active', ends_at: ends },
        new Date(ends.getTime() - 1),
      ),
    ).toBe('active');
    expect(trialStateAt({ state: 'active', ends_at: ends }, ends)).toBe(
      'expired',
    );
    expect(trialStateAt({ state: 'cancelled', ends_at: ends }, NOW)).toBe(
      'cancelled',
    );
  });

  it('BP-SAAS-TRIAL-001 FR-011: an offer without approved trial terms cannot start a trial', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    await expect(
      new TenantTrialService(
        { requireOperatorAtEffect: async () => undefined },
        db.prisma,
      ).start(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
      details: { reason: 'no_trial_terms' },
    });
    expect(db.trials).toHaveLength(0);
  });
});
