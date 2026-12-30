/**
 * Feature 40 FR-009 (BP-UX-ERROR-RECOVERY-001): pre-authentication routes MUST
 * NOT reveal whether an account exists; every answer is the same status, code
 * and body for a known and an unknown account.
 *
 * PENDING-MIGRATION-COVERAGE: webauthn_ceremonies @ 20260904170000_canonical_passkey_ceremonies.sql
 */
import { GoneException, UnauthorizedException } from '@nestjs/common';
import { beginPasskeyAuthentication } from './passkey-authentication.helper';
import { AuthUsernameController } from './auth-username.controller';
import {
  PRE_AUTH_CEREMONY_NEUTRAL_ERROR,
  UX_PRE_AUTH_CEREMONY_ROUTES,
  isPreAuthCeremonyPath,
  neutralizePreAuthCeremonyError,
} from '../common/ux/ux-error-recovery.helper';
import { ErrorCode } from '../common/errors/error-codes';

const RP = {
  rpId: 'app.brightpath.test',
  rpName: 'BrightPath',
  origins: ['https://app.brightpath.test'],
};
const USER_ID = '10000000-0000-4000-8000-000000000001';
const TENANT_ID = '20000000-0000-4000-8000-000000000002';

function passkeyHarness(known: boolean) {
  const prisma = {
    profiles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          known
            ? [{ id: USER_ID, tenant_id: TENANT_ID, status: 'active' }]
            : [],
        ),
      findUnique: jest.fn(),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    webauthn_credentials: {
      findMany: jest.fn().mockResolvedValue(
        known
          ? [
              {
                id: '000000000001',
                credential_id:
                  Buffer.from('known-credential').toString('base64url'),
                transports: ['internal'],
              },
            ]
          : [],
      ),
    },
    webauthn_ceremonies: {
      create: jest.fn().mockResolvedValue({ id: 'ceremony' }),
    },
    // INV-TRUTH-004/006: the credential inventory is read completely in one
    // repeatable-read transaction over this same client.
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (work: (tx: typeof prisma) => unknown) => work(prisma),
  );
  return {
    prisma,
    dependencies: {
      prisma,
      rateLimit: { check: jest.fn().mockResolvedValue({ allowed: true }) },
      encryption: {},
      provider: {},
      rp: RP,
    } as never,
  };
}

describe('FR-009 pre-auth non-disclosure (BP-UX-ERROR-RECOVERY-001)', () => {
  const priorKey = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'test-only-fr-009-hmac-key';
  });
  afterAll(() => {
    if (priorKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = priorKey;
  });

  it('FR-009 passkey options are identical for an account with passkeys and an unknown email', async () => {
    const known = passkeyHarness(true);
    const unknown = passkeyHarness(false);
    const a = await beginPasskeyAuthentication(
      known.dependencies,
      { email: 'known@example.com' },
      '203.0.113.10',
    );
    const b = await beginPasskeyAuthentication(
      unknown.dependencies,
      { email: 'nobody@example.com' },
      '203.0.113.10',
    );
    const strip = (o: typeof a) => {
      const { challenge: _c, ...rest } = o.options.publicKey;
      return rest;
    };
    expect(strip(a)).toEqual(strip(b));
    expect(Object.keys(a)).toEqual(Object.keys(b));
    expect(a.options.publicKey.allowCredentials ?? []).toHaveLength(0);
    expect(JSON.stringify(a)).not.toContain(
      Buffer.from('known-credential').toString('base64url'),
    );
    // The owner stays bound server-side only.
    expect(
      known.prisma.webauthn_ceremonies.create.mock.calls[0][0].data,
    ).toMatchObject({
      user_id: USER_ID,
      tenant_id: TENANT_ID,
    });
    expect(
      unknown.prisma.webauthn_ceremonies.create.mock.calls[0][0].data,
    ).toMatchObject({
      user_id: null,
      tenant_id: null,
    });
  });

  it('FR-009 every credential ceremony route is in the neutralised set', () => {
    for (const route of [
      '/api/v1/auth/web-session/login',
      '/api/v1/auth/passkeys/authentication/options',
      '/api/v1/auth/passkeys/authentication/verify',
    ]) {
      expect(isPreAuthCeremonyPath(route)).toBe(true);
    }
    expect(UX_PRE_AUTH_CEREMONY_ROUTES.length).toBeGreaterThanOrEqual(3);
  });

  it('FR-009 unknown account, wrong credential and existence codes leave as one envelope', () => {
    const answers = [
      neutralizePreAuthCeremonyError('UNAUTHORIZED', 401),
      neutralizePreAuthCeremonyError('CONFLICT', 409),
      neutralizePreAuthCeremonyError(ErrorCode.RESOURCE_NOT_FOUND, 404),
      neutralizePreAuthCeremonyError(ErrorCode.TENANT_SUSPENDED, 403),
    ];
    for (const answer of answers) {
      expect(answer).toEqual({ ...PRE_AUTH_CEREMONY_NEUTRAL_ERROR });
    }
    const login = new UnauthorizedException('Authentication failed');
    expect(
      neutralizePreAuthCeremonyError('UNAUTHORIZED', login.getStatus()),
    ).toEqual(answers[0]);
  });

  it('FR-009 public username resolution answers the same for any username', async () => {
    const controller = new AuthUsernameController({} as never);
    const outcomes = await Promise.all(
      ['existing.user', 'no.such.user'].map((u) =>
        controller.resolveUsername(u).then(
          () => null,
          (e: unknown) => e,
        ),
      ),
    );
    const lookups = await Promise.all(
      ['existing.user', 'no.such.user'].map((username) =>
        controller.lookupEmailByUsername({ username } as never).then(
          () => null,
          (e: unknown) => e,
        ),
      ),
    );
    for (const e of [...outcomes, ...lookups]) {
      expect(e).toBeInstanceOf(GoneException);
      expect((e as GoneException).getResponse()).toEqual(
        (outcomes[0] as GoneException).getResponse(),
      );
    }
  });
});
