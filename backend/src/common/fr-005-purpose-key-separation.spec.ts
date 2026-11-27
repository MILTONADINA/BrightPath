/**
 * Feature 80 FR-005 (BP-BLUEPRINT-0425-001): keys are separated by purpose;
 * one key never serves two purposes; provider JWT verification material is
 * never the root of an application encryption or signing key. Overlap
 * (rollout step 3): legacy raw-root digests verify only inside the bounded
 * PURPOSE_KEY_LEGACY_DIGEST_UNTIL window.
 */
import { createHmac } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import {
  DIGEST_KEY_PURPOSES,
  FIELD_ENVELOPE_INFO_LABELS,
  LEGACY_DIGEST_WINDOW_ENV,
  PURPOSE_KEY_INFO,
  PurposeKeyUnavailableError,
  derivePurposeKey,
  legacyDigestAdmitted,
  matchesPurposeDigest,
  purposeDigest,
  purposeDigestCandidates,
  purposeKey,
  purposeKeyBindings,
  purposeKeyFingerprint,
  resetPurposeKeysForTest,
} from './purpose-keys.helper';
import { checkPurposeSeparation } from './graph-security-keys-supply-chain-policy-helper';
import { resetValidatedSecretsForTest } from '../config/validated-secrets';
import { sensitiveIdentifierDigest } from '../auth/passkey-crypto.helper';
import {
  hashInvitationToken,
  invitationTokenDigestCandidates,
} from '../onboarding/invitation-token.helper';
import {
  hashOnboardingOtpCode,
  matchesOnboardingOtpCode,
} from '../onboarding/onboarding-otp-code.helper';
import {
  digestInvitationContact,
  matchesInvitationContactDigest,
} from '../identity/identity-invitation-token.helper';
import {
  createGradeRevivalToken,
  hasValidGradeRevivalToken,
  type GradeTombstoneCapability,
} from '../sync/sync-grade-revival';
import { eventFeedCursorKeyConfig } from '../events/events.module';
import { EventFeedCursorService } from '../events/event-feed-cursor.service';

const ROOT = 'fr005-test-root-0123456789abcdef0123456789abcdef';
const JWT = 'fr005-provider-jwt-secret-must-never-root-a-key-000';
const ISOLATED = [
  'ENCRYPTION_KEY',
  'SUPABASE_JWT_SECRET',
  'EVENT_FEED_CURSOR_SECRET',
  LEGACY_DIGEST_WINDOW_ENV,
] as const;

/** Independent re-implementation of the pre-FR-005 raw-root digest. */
function legacyRawRootDigest(parts: string[]): string {
  const mac = createHmac('sha256', ROOT);
  parts.forEach((part, i) => {
    if (i > 0) mac.update('\0');
    mac.update(part, 'utf8');
  });
  return mac.digest('hex');
}

const grade: GradeTombstoneCapability = {
  tenantId: 't-1',
  userId: 'u-1',
  existingId: 'g-1',
  deletedAt: new Date('2026-10-01T00:00:00.000Z'),
  updatedAt: new Date('2026-10-01T00:00:00.000Z'),
  dto: {
    id: 'g-1',
    student_id: 's-1',
    subject_id: 'sub-1',
    assessment_id: 'a-1',
    class_section_id: 'c-1',
    term_id: 'term-1',
    marks_obtained: 40,
    max_marks: 50,
  } as GradeTombstoneCapability['dto'],
};

function gradeBody(): string {
  const { dto } = grade;
  return JSON.stringify([
    'brightpath-grade-revival-v1',
    grade.tenantId,
    grade.userId,
    grade.existingId,
    grade.deletedAt.toISOString(),
    grade.updatedAt.toISOString(),
    dto.id,
    dto.student_id,
    dto.subject_id,
    dto.assessment_id,
    dto.class_section_id,
    dto.term_id,
    dto.marks_obtained,
    dto.max_marks,
    null,
    null,
    null,
  ]);
}

describe('FR-005 purpose-separated keys', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const name of ISOLATED) {
      saved[name] = process.env[name];
      delete process.env[name];
    }
    process.env.ENCRYPTION_KEY = ROOT;
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
  });

  afterEach(() => {
    for (const name of ISOLATED) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
  });

  it('FR-005 distinct purposes get distinct keys, labels and fingerprints, none equal to the root', () => {
    const labels = Object.values(PURPOSE_KEY_INFO);
    expect(new Set([...labels, ...FIELD_ENVELOPE_INFO_LABELS]).size).toBe(
      labels.length + FIELD_ENVELOPE_INFO_LABELS.length,
    );
    const keys = DIGEST_KEY_PURPOSES.map((p) => purposeKey(p).toString('hex'));
    expect(new Set(keys).size).toBe(DIGEST_KEY_PURPOSES.length);
    for (const key of keys) {
      expect(key).not.toBe(Buffer.from(ROOT, 'utf8').toString('hex'));
      expect(key).toHaveLength(64);
    }
    const prints = DIGEST_KEY_PURPOSES.map(purposeKeyFingerprint);
    expect(new Set(prints).size).toBe(DIGEST_KEY_PURPOSES.length);
    expect(
      derivePurposeKey(ROOT, 'ONBOARDING_OTP').equals(
        purposeKey('ONBOARDING_OTP'),
      ),
    ).toBe(true);
  });

  it('FR-005 the same input digests differently under every purpose and never as the raw-root HMAC', () => {
    const parts = ['ns', 'value'];
    const digests = DIGEST_KEY_PURPOSES.map((p) => purposeDigest(p, parts));
    expect(new Set(digests).size).toBe(DIGEST_KEY_PURPOSES.length);
    expect(digests).not.toContain(legacyRawRootDigest(parts));
  });

  it('FR-005 every switched helper writes under its own purpose key, not the shared root', () => {
    expect(sensitiveIdentifierDigest('passkey-network', '10.0.0.1')).toBe(
      purposeDigest('PASSKEY_DIGEST', ['passkey-network', '10.0.0.1']),
    );
    expect(hashInvitationToken('tok')).toBe(
      purposeDigest('INVITATION_TOKEN', ['invitation-token:v1', 'tok']),
    );
    expect(hashOnboardingOtpCode('123456')).toBe(
      purposeDigest('ONBOARDING_OTP', ['onboarding-otp-code:v1', '123456']),
    );
    expect(digestInvitationContact(' A@B.example ')).toBe(
      purposeDigest('INVITATION_CONTACT', [
        'identity-invitation-contact:v1',
        'a@b.example',
      ]),
    );
    expect(createGradeRevivalToken(grade)).toBe(
      purposeDigest('GRADE_REVIVAL_CAPABILITY', [gradeBody()]),
    );
    expect(hashInvitationToken('tok')).not.toBe(
      legacyRawRootDigest(['invitation-token:v1', 'tok']),
    );
  });

  it('FR-005 SUPABASE_JWT_SECRET is never a key root: without ENCRYPTION_KEY every purpose refuses', () => {
    delete process.env.ENCRYPTION_KEY;
    process.env.SUPABASE_JWT_SECRET = JWT;
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
    for (const purpose of DIGEST_KEY_PURPOSES)
      expect(() => purposeKey(purpose)).toThrow(PurposeKeyUnavailableError);
    expect(() => hashOnboardingOtpCode('123456')).toThrow(
      'OTP code key is unavailable',
    );
    expect(() => createGradeRevivalToken(grade)).toThrow(
      'Grade revival capability key is unavailable',
    );
  });

  it('FR-005 bindings name only ENCRYPTION_KEY as root and pass the separation gate', () => {
    const bindings = purposeKeyBindings();
    expect(bindings.map((b) => b.root_secret_name)).toEqual(
      DIGEST_KEY_PURPOSES.map(() => 'ENCRYPTION_KEY'),
    );
    expect(checkPurposeSeparation(bindings)).toEqual({ kind: 'ALLOW' });
    expect(
      checkPurposeSeparation([
        {
          purpose: 'CURSOR_SIGNING',
          root_fingerprint: 'aaaaaaaaaaaa',
          root_secret_name: 'SUPABASE_JWT_SECRET',
        },
      ]).kind,
    ).toBe('FAIL_GATE');
  });

  it('FR-005 / O-26-1 the cursor key comes only from EVENT_FEED_CURSOR_SECRET; a missing key fails closed', () => {
    process.env.SUPABASE_JWT_SECRET = JWT;
    const only = (env: Record<string, string>) =>
      ({ get: (k: string) => env[k] }) as unknown as ConfigService;

    const withoutCursor = eventFeedCursorKeyConfig(
      only({ SUPABASE_JWT_SECRET: JWT }),
    );
    expect(withoutCursor.get('SUPABASE_JWT_SECRET')).toBeUndefined();
    expect(() => new EventFeedCursorService(withoutCursor)).toThrow();

    const withCursor = eventFeedCursorKeyConfig(
      only({
        SUPABASE_JWT_SECRET: JWT,
        EVENT_FEED_CURSOR_SECRET: 'dedicated-cursor-key',
      }),
    );
    expect(withCursor.get('SUPABASE_JWT_SECRET')).toBe('dedicated-cursor-key');
    const viaCursor = new EventFeedCursorService(withCursor);
    const viaJwt = new EventFeedCursorService(
      eventFeedCursorKeyConfig(only({ EVENT_FEED_CURSOR_SECRET: JWT })),
    );
    const cursor = viaCursor.encode('t-1', 'u-1', 7n);
    expect(viaCursor.decode(cursor, 't-1', 'u-1')?.cursor).toBe(7n);
    expect(viaJwt.decode(cursor, 't-1', 'u-1')).toBeNull();
  });

  describe('legacy raw-root digests verify only inside the bounded window', () => {
    const now = new Date('2026-11-12T00:00:00.000Z');
    const future = new Date('2026-12-01T00:00:00.000Z');
    const past = new Date('2026-11-01T00:00:00.000Z');
    const otpParts = ['onboarding-otp-code:v1', '123456'];

    it('FR-005 the window is closed when unset, past or invalid and open only before its end', () => {
      expect(legacyDigestAdmitted(now, null)).toBe(false);
      expect(legacyDigestAdmitted(now, past)).toBe(false);
      expect(legacyDigestAdmitted(now, now)).toBe(false);
      expect(legacyDigestAdmitted(now, future)).toBe(true);
      process.env[LEGACY_DIGEST_WINDOW_ENV] = 'not-a-date';
      expect(legacyDigestAdmitted(now)).toBe(false);
    });

    it('FR-005 candidates add the legacy digest only while the window is open', () => {
      const legacy = legacyRawRootDigest(otpParts);
      expect(
        purposeDigestCandidates('ONBOARDING_OTP', otpParts, 'hex', now, null),
      ).toEqual([purposeDigest('ONBOARDING_OTP', otpParts)]);
      expect(
        purposeDigestCandidates('ONBOARDING_OTP', otpParts, 'hex', now, future),
      ).toEqual([purposeDigest('ONBOARDING_OTP', otpParts), legacy]);
      expect(
        matchesPurposeDigest(
          'ONBOARDING_OTP',
          legacy,
          otpParts,
          'hex',
          now,
          past,
        ),
      ).toBe(false);
      expect(
        matchesPurposeDigest(
          'ONBOARDING_OTP',
          legacy,
          otpParts,
          'hex',
          now,
          future,
        ),
      ).toBe(true);
    });

    it('FR-005 helpers reject legacy digests with no window and accept them inside an open window', () => {
      const legacyOtp = legacyRawRootDigest(otpParts);
      const legacyContact = legacyRawRootDigest([
        'identity-invitation-contact:v1',
        'a@b.example',
      ]);
      const legacyGrade = legacyRawRootDigest([gradeBody()]);
      const legacyInvite = legacyRawRootDigest(['invitation-token:v1', 'tok']);

      expect(matchesOnboardingOtpCode(legacyOtp, '123456')).toBe(false);
      expect(matchesInvitationContactDigest(legacyContact, 'a@b.example')).toBe(
        false,
      );
      expect(hasValidGradeRevivalToken(grade, legacyGrade)).toBe(false);
      expect(invitationTokenDigestCandidates('tok')).not.toContain(
        legacyInvite,
      );

      process.env[LEGACY_DIGEST_WINDOW_ENV] = new Date(
        Date.now() + 86_400_000,
      ).toISOString();
      expect(matchesOnboardingOtpCode(legacyOtp, '123456')).toBe(true);
      expect(matchesInvitationContactDigest(legacyContact, 'a@b.example')).toBe(
        true,
      );
      expect(hasValidGradeRevivalToken(grade, legacyGrade)).toBe(true);
      expect(invitationTokenDigestCandidates('tok')).toContain(legacyInvite);

      process.env[LEGACY_DIGEST_WINDOW_ENV] = new Date(
        Date.now() - 86_400_000,
      ).toISOString();
      expect(matchesOnboardingOtpCode(legacyOtp, '123456')).toBe(false);
      expect(hasValidGradeRevivalToken(grade, legacyGrade)).toBe(false);
    });

    it('FR-005 new-form digests always verify and a wrong code never does', () => {
      expect(
        matchesOnboardingOtpCode(hashOnboardingOtpCode('123456'), '123456'),
      ).toBe(true);
      expect(
        matchesOnboardingOtpCode(hashOnboardingOtpCode('123456'), '654321'),
      ).toBe(false);
      expect(
        hasValidGradeRevivalToken(grade, createGradeRevivalToken(grade)),
      ).toBe(true);
      expect(hasValidGradeRevivalToken(grade, 'f'.repeat(64))).toBe(false);
    });
  });
});
