import 'reflect-metadata';
import { validateSync } from 'class-validator';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { UxConfirmedEffectDto } from './ux-effect-confirmation.dto';
import {
  UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES,
  assertConfirmationFresh,
  assertWellFormedSubject,
  canonicalEffectJson,
  computeEffectDigest,
  confirmationSemanticInput,
  confirmationSourceGrantsAuthority,
  exactLiteralConfirmed,
  type UxEffectSubject,
} from './ux-effect-confirmation.helper';
import {
  UX_STORAGE_STATES,
  canTransition,
  draftRestoreVerdict,
  resumeOffered,
  storageStateLabelKey,
  uploadsEnabled,
} from './ux-draft-file.helper';

const subject = (o: Partial<UxEffectSubject> = {}): UxEffectSubject => ({
  subject_id: 'inv-1',
  amount_minor: '150000',
  currency: 'KES',
  effect_kind: 'PAYMENT.RECORD',
  resource_version: '2026-06-01T00:00:00.000Z',
  ...o,
});

describe('effect confirmation binding (FR-008)', () => {
  it('canonical JSON has a fixed key order and explicit nulls', () => {
    expect(canonicalEffectJson(subject())).toBe(
      '{"amount_minor":"150000","currency":"KES","effect_kind":"PAYMENT.RECORD","resource_version":"2026-06-01T00:00:00.000Z","subject_id":"inv-1"}',
    );
    expect(
      canonicalEffectJson(subject({ amount_minor: null, currency: null })),
    ).toContain('"amount_minor":null,"currency":null');
  });
  it.each<[string, Partial<UxEffectSubject>]>([
    ['no subject id', { subject_id: '' }],
    ['no effect kind', { effect_kind: '' }],
    ['no resource version', { resource_version: '' }],
    ['amount without currency', { currency: null }],
    ['currency without amount', { amount_minor: null }],
    ['decimal amount', { amount_minor: '1.5' }],
    ['leading zero amount', { amount_minor: '007' }],
    ['non-numeric amount', { amount_minor: 'abc' }],
    ['unsupported currency', { currency: 'ZZZ' }],
  ])('refuses a malformed subject: %s', (_n, patch) => {
    expect(() => assertWellFormedSubject(subject(patch))).toThrow(TypeError);
  });
  it('accepts zero, negative and 31-digit minor amounts', () => {
    for (const amount_minor of ['0', '-500', '9'.repeat(31)]) {
      expect(() =>
        assertWellFormedSubject(subject({ amount_minor })),
      ).not.toThrow();
    }
    expect(() =>
      assertWellFormedSubject(subject({ amount_minor: '9'.repeat(32) })),
    ).toThrow(TypeError);
  });
  it('the digest changes with any element the user was shown', () => {
    const base = computeEffectDigest(subject());
    expect(base).toMatch(/^[a-f0-9]{64}$/);
    for (const patch of [
      { subject_id: 'inv-2' },
      { amount_minor: '150001' },
      { currency: 'UGX' },
      { effect_kind: 'INVOICE.VOID' },
      { resource_version: '2026-06-02T00:00:00.000Z' },
    ]) {
      expect(computeEffectDigest(subject(patch))).not.toBe(base);
    }
    expect(computeEffectDigest(subject())).toBe(base);
  });

  describe('assertConfirmationFresh', () => {
    const fresh = (digest: string | null | undefined, current = subject()) =>
      assertConfirmationFresh({
        confirmed_effect_digest: digest,
        current,
        authority_rechecked_in_transaction: true,
      });
    const stale = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        expect(e).toBeInstanceOf(DomainException);
        expect((e as DomainException).getResponse()).toMatchObject({
          code: ErrorCode.UX_CONFIRMATION_STALE,
        });
        return;
      }
      throw new Error('expected a stale refusal');
    };
    it('returns the recomputed digest when the confirmed one matches current state', () => {
      const digest = computeEffectDigest(subject());
      expect(fresh(digest)).toBe(digest);
    });
    it('refuses when server state moved after the preview', () => {
      stale(() =>
        fresh(computeEffectDigest(subject()), subject({ amount_minor: '1' })),
      );
    });
    it.each([
      undefined,
      null,
      '',
      'abc',
      'A'.repeat(64),
      'a'.repeat(63),
      'a'.repeat(65),
      'a'.repeat(64),
    ])('refuses a missing, malformed or wrong digest %p', (digest) => {
      stale(() => fresh(digest as never));
    });
    it('refuses a skipped in-transaction authority recheck even with the right digest', () => {
      stale(() =>
        assertConfirmationFresh({
          confirmed_effect_digest: computeEffectDigest(subject()),
          current: subject(),
          authority_rechecked_in_transaction: false as never,
        }),
      );
    });
  });

  it('no client-side confirmation source ever grants authority', () => {
    for (const source of [
      ...UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES,
      'SERVER',
      '',
    ]) {
      expect(confirmationSourceGrantsAuthority(source)).toBe(false);
    }
  });
  it('the confirmed digest is part of the idempotency semantic input', () => {
    expect(confirmationSemanticInput('op.x', 'd1')).toEqual({
      operation_id: 'op.x',
      confirmed_effect_digest: 'd1',
    });
    expect(confirmationSemanticInput('op.x', 'd1')).not.toEqual(
      confirmationSemanticInput('op.x', 'd2'),
    );
  });
  describe('exactLiteralConfirmed', () => {
    it('matches only the exact literal, unicode-normalised, with no trim or case folding', () => {
      expect(exactLiteralConfirmed('ADM-001', 'ADM-001')).toBe(true);
      expect(exactLiteralConfirmed('café', 'café')).toBe(true);
      expect(exactLiteralConfirmed('ADM-001', 'adm-001')).toBe(false);
      expect(exactLiteralConfirmed('ADM-001', ' ADM-001')).toBe(false);
      expect(exactLiteralConfirmed('ADM-001', 'ADM-0011')).toBe(false);
    });
    it('an empty or non-string expectation never confirms', () => {
      expect(exactLiteralConfirmed('', '')).toBe(false);
      expect(exactLiteralConfirmed(undefined as never, 'x')).toBe(false);
      expect(exactLiteralConfirmed('x', undefined as never)).toBe(false);
      expect(exactLiteralConfirmed('1', 1 as never)).toBe(false);
    });
  });
});

describe('UxConfirmedEffectDto', () => {
  const check = (v: unknown) =>
    validateSync(
      Object.assign(new UxConfirmedEffectDto(), { confirmed_effect_digest: v }),
    );
  it('accepts only a 64-char lowercase hex digest', () => {
    expect(check('a'.repeat(64))).toEqual([]);
    for (const bad of [
      'A'.repeat(64),
      'a'.repeat(63),
      'g'.repeat(64),
      '',
      5,
      undefined,
      null,
    ]) {
      expect(check(bad).length).toBeGreaterThan(0);
    }
  });
});

describe('draft/file lifecycle (FR-006 / FR-007)', () => {
  it('a stored object only moves forward through quarantine, scan and authorization', () => {
    const allowed: Array<[string, string]> = [
      ['UPLOADING', 'QUARANTINED'],
      ['QUARANTINED', 'SCANNED'],
      ['SCANNED', 'AUTHORIZED'],
      ['AUTHORIZED', 'ATTACHED'],
      ['UPLOADING', 'REJECTED'],
      ['AUTHORIZED', 'REJECTED'],
    ];
    for (const [a, b] of allowed)
      expect(canTransition(a as never, b as never)).toBe(true);
    for (const [a, b] of [
      ['UPLOADING', 'ATTACHED'],
      ['QUARANTINED', 'ATTACHED'],
      ['SCANNED', 'ATTACHED'],
      ['ATTACHED', 'REJECTED'],
      ['REJECTED', 'UPLOADING'],
      ['ATTACHED', 'ATTACHED'],
    ]) {
      expect(canTransition(a as never, b as never)).toBe(false);
    }
  });
  it('only ATTACHED is ever labelled attached; middle states read as checking', () => {
    const labels = Object.fromEntries(
      UX_STORAGE_STATES.map((s) => [s, storageStateLabelKey(s)]),
    );
    expect(labels).toEqual({
      UPLOADING: 'files.state.uploading',
      QUARANTINED: 'files.state.checking',
      SCANNED: 'files.state.checking',
      AUTHORIZED: 'files.state.checking',
      ATTACHED: 'files.state.attached',
      REJECTED: 'files.state.rejected',
    });
  });
  it('no resume protocol or upload profile is proven for the first school profile', () => {
    expect(resumeOffered('tus')).toBe(false);
    expect(resumeOffered(null)).toBe(false);
    expect(resumeOffered(undefined)).toBe(false);
    expect(uploadsEnabled('FIRST_SCHOOL_PORTAL_V1')).toBe(false);
  });
  it('no draft is restorable until a journey is promised for the profile', () => {
    const partition = { principal_id: 'p', tenant_id: 't', school_id: 's' };
    const draft = { journey_id: 'admission', partition, encrypted: true };
    expect(
      draftRestoreVerdict('FIRST_SCHOOL_PORTAL_V1', draft, partition),
    ).toEqual({ restore: false, reason: 'not_promised' });
    expect(draftRestoreVerdict('UNKNOWN_PROFILE', draft, partition)).toEqual({
      restore: false,
      reason: 'not_promised',
    });
  });
});
