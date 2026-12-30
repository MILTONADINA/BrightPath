// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts none carries a forbidden feature-21 legacy pattern.
import * as fs from 'fs';
import * as path from 'path';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  IDENTITY_CEREMONY_ENV,
  IdentityCeremonyConfigError,
  invitationExpiresAt,
  parseIdentityCeremonyConfig,
  requireIdentityCeremonyConfig,
} from './identity-ceremony.config';

/**
 * FR-025 (AUTH-CEREMONY-LIFETIMES): lifetimes and budgets come from validated
 * configuration, never code constants; the setup link never outlives the
 * invitation; a duplicated constant in source fails this suite.
 */
const VALID = {
  BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
  BFF_SETUP_LINK_SECONDS: String(72 * 3600),
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: String(3600),
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: String(15 * 60),
};

describe('FR-025 ceremony configuration', () => {
  it('reads every value from configuration', () => {
    const config = parseIdentityCeremonyConfig(VALID);
    expect(config.invitationExpirySeconds).toBe(
      Number(VALID.BFF_INVITATION_EXPIRY_SECONDS),
    );
    expect(config.ceremonyIssueLimit).toBe(3);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it.each(Object.values(IDENTITY_CEREMONY_ENV))(
    'fails closed when %s is missing',
    (name) => {
      const env: Record<string, string | undefined> = {
        ...VALID,
        [name]: undefined,
      };
      expect(() => parseIdentityCeremonyConfig(env)).toThrow(
        IdentityCeremonyConfigError,
      );
    },
  );

  it.each(['0', '-1', '1.5', 'abc', ' ', '99999999999'])(
    'rejects malformed value %p',
    (raw) => {
      expect(() =>
        parseIdentityCeremonyConfig({
          ...VALID,
          BFF_CEREMONY_ISSUE_LIMIT: raw,
        }),
      ).toThrow(IdentityCeremonyConfigError);
    },
  );

  it('refuses a setup link that outlives the invitation', () => {
    const env = {
      ...VALID,
      BFF_SETUP_LINK_SECONDS: String(
        Number(VALID.BFF_INVITATION_EXPIRY_SECONDS) + 1,
      ),
    };
    expect(() => parseIdentityCeremonyConfig(env)).toThrow(
      IdentityCeremonyConfigError,
    );
  });

  it('never echoes the raw value in the error', () => {
    try {
      parseIdentityCeremonyConfig({
        ...VALID,
        BFF_CEREMONY_CLAIM_ATTEMPTS: 'secret-ish',
      });
      throw new Error('expected a refusal');
    } catch (error) {
      expect(error).toBeInstanceOf(IdentityCeremonyConfigError);
      expect(String((error as Error).message)).not.toContain('secret-ish');
    }
  });

  it('maps an invalid configuration to IDENTITY.CONFIG.UNAVAILABLE before any write', () => {
    try {
      requireIdentityCeremonyConfig({});
      throw new Error('expected refusal');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(
        ErrorCode.IDENTITY_CONFIG_UNAVAILABLE,
      );
    }
  });

  it('computes the expiry from configuration at issue time', () => {
    const config = parseIdentityCeremonyConfig(VALID);
    const issued = new Date('2026-11-10T00:00:00.000Z');
    expect(invitationExpiresAt(issued, config).toISOString()).toBe(
      '2026-11-13T00:00:00.000Z',
    );
  });
});

describe('FR-025 no source constant duplicates a ceremony lifetime', () => {
  const root = path.resolve(__dirname, '..');
  const FORBIDDEN: RegExp[] = [
    /\b259200\b/,
    /\b72\s*\*\s*60\s*\*\s*60\b/,
    /\b72\s*\*\s*3600\b/,
    /INVITATION_EXPIRY_HOURS\s*=\s*\d/,
    /SETUP_LINK_SECONDS\s*=\s*\d/,
    /CEREMONY_(ISSUE_LIMIT|CLAIM_ATTEMPTS|ISSUE_WINDOW_SECONDS)\s*=\s*\d/,
    /VERIFICATION_(LIMIT|WINDOW_SECONDS)\s*=\s*\d/,
  ];

  function sources(dir: string, out: string[] = []): string[] {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) sources(full, out);
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts'))
        out.push(full);
    }
    return out;
  }

  /**
   * The ONLY tolerated duplicate: the legacy user_invitations_v2 path, whose
   * published DTO pins `expires_in_hours` to 72 (a breaking-change-checked
   * OpenAPI contract). DC-3 contracts that table after the identity_invitations
   * cutover; until then FR-025 is NOT complete for the legacy path, and this
   * list may only shrink.
   */
  const LEGACY_PENDING_CONTRACTION = new Set([
    'onboarding/invitation-token.helper.ts',
  ]);

  it('finds no hard-coded duplicate in backend/src outside the named legacy file', () => {
    const offenders: string[] = [];
    for (const file of sources(root)) {
      if (
        LEGACY_PENDING_CONTRACTION.has(
          path.relative(root, file).split(path.sep).join('/'),
        )
      ) {
        continue;
      }
      const text = fs.readFileSync(file, 'utf8');
      for (const pattern of FORBIDDEN) {
        if (pattern.test(text))
          offenders.push(`${path.relative(root, file)} ${pattern}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
