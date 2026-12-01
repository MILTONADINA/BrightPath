import { DomainException } from './errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from './errors/error-codes';
import {
  assertConfirmedEffectDigest,
  computeEffectDigest,
  EffectDigestInput,
} from './ux-effect-digest.helper';

const base: EffectDigestInput = {
  subjectId: '6f1c2b1e-0000-4000-8000-000000000001',
  amountMinor: '150000',
  currency: 'NGN',
  effectKind: 'FIN_MANUAL_SETTLEMENT',
  resourceVersion: 7,
};

describe('FR-008 BP-UX-EFFECT-CONFIRMATION-001 effect_digest binding', () => {
  it('is stable for identical inputs and independent of key order', () => {
    const reordered = {
      resourceVersion: 7,
      effectKind: 'FIN_MANUAL_SETTLEMENT',
      currency: 'NGN',
      amountMinor: '150000',
      subjectId: base.subjectId,
    };
    expect(computeEffectDigest(reordered)).toBe(computeEffectDigest(base));
    expect(computeEffectDigest(base)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes when the amount, subject, effect or resource version changes', () => {
    const digest = computeEffectDigest(base);
    expect(computeEffectDigest({ ...base, amountMinor: '150001' })).not.toBe(
      digest,
    );
    expect(
      computeEffectDigest({
        ...base,
        subjectId: '6f1c2b1e-0000-4000-8000-000000000002',
      }),
    ).not.toBe(digest);
    expect(
      computeEffectDigest({ ...base, effectKind: 'FIN_CORRECTION' }),
    ).not.toBe(digest);
    expect(computeEffectDigest({ ...base, resourceVersion: 8 })).not.toBe(
      digest,
    );
    expect(computeEffectDigest({ ...base, currency: 'KES' })).not.toBe(digest);
  });

  it('rejects a stale confirmation for another amount with UX.CONFIRMATION.STALE and no value echo', () => {
    const confirmed = computeEffectDigest(base);
    const current = computeEffectDigest({ ...base, amountMinor: '999900' });
    let caught: unknown;
    try {
      assertConfirmedEffectDigest(current, confirmed);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(DomainException);
    const exc = caught as DomainException;
    expect(exc.code).toBe(ErrorCode.UX_CONFIRMATION_STALE);
    expect(exc.getStatus()).toBe(409);
    expect(JSON.stringify(exc.getResponse())).not.toContain(current);
    expect(JSON.stringify(exc.getResponse())).not.toContain(confirmed);
  });

  it('rejects a missing confirmed digest and accepts a matching one', () => {
    const current = computeEffectDigest(base);
    expect(() => assertConfirmedEffectDigest(current, undefined)).toThrow(
      DomainException,
    );
    expect(() => assertConfirmedEffectDigest(current, null)).toThrow(
      DomainException,
    );
    expect(() => assertConfirmedEffectDigest(current, current)).not.toThrow();
  });

  it('refuses malformed inputs before hashing (amount, currency, subject)', () => {
    expect(() => computeEffectDigest({ ...base, amountMinor: '1.5' })).toThrow(
      DomainException,
    );
    expect(() => computeEffectDigest({ ...base, amountMinor: '-1' })).toThrow(
      DomainException,
    );
    expect(() => computeEffectDigest({ ...base, currency: 'ngn' })).toThrow(
      DomainException,
    );
    expect(() => computeEffectDigest({ ...base, subjectId: ' ' })).toThrow(
      DomainException,
    );
  });
});

describe('FR-010 UX.OUTCOME.RECONCILE_REQUIRED registry', () => {
  it('registers the reconcile code in DOMAIN.CATEGORY.SPECIFIC form with a 409 status', () => {
    expect(ErrorCode.UX_RECONCILE_REQUIRED).toBe(
      'UX.OUTCOME.RECONCILE_REQUIRED',
    );
    expect(ERROR_STATUS_MAP[ErrorCode.UX_RECONCILE_REQUIRED]).toBe(409);
  });

  it('is thrown as a typed DomainException carrying the code', () => {
    const exc = new DomainException(
      ErrorCode.UX_RECONCILE_REQUIRED,
      'We could not confirm; check status',
    );
    expect(exc.code).toBe('UX.OUTCOME.RECONCILE_REQUIRED');
    expect(exc.getStatus()).toBe(409);
  });
});

describe('FR-008 UX.CONFIRMATION.STALE registry', () => {
  it('registers the stale code in DOMAIN.CATEGORY.SPECIFIC form with a 409 status', () => {
    expect(ErrorCode.UX_CONFIRMATION_STALE).toBe('UX.CONFIRMATION.STALE');
    expect(ERROR_STATUS_MAP[ErrorCode.UX_CONFIRMATION_STALE]).toBe(409);
  });
});
