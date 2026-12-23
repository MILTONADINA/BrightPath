/**
 * PENDING-MIGRATION-COVERAGE: webauthn_ceremonies @ 20260904170000_canonical_passkey_ceremonies.sql
 */
import {
  ConflictException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import {
  beginPasskeyAuthentication,
  finishPasskeyAuthentication,
} from './passkey-authentication.helper';
import { passkeyOperationDigest } from './passkey-crypto.helper';
import type { VerifyPasskeyAuthenticationDto } from './dto/passkey.dto';

const RP = {
  rpId: 'app.brightpath.test',
  rpName: 'BrightPath',
  origins: ['https://app.brightpath.test'],
};
const USER_ID = '10000000-0000-4000-8000-000000000001';
const TENANT_ID = '20000000-0000-4000-8000-000000000002';
const CEREMONY_ID = '30000000-0000-4000-8000-000000000003';

function input(
  overrides: Partial<VerifyPasskeyAuthenticationDto> = {},
): VerifyPasskeyAuthenticationDto {
  return {
    ceremonyId: CEREMONY_ID,
    credentialId: 'Y3JlZGVudGlhbA',
    clientDataJSON: 'Y2xpZW50',
    authenticatorData: 'YXV0aA',
    signature: 'c2lnbmF0dXJl',
    ...overrides,
  };
}

function harness() {
  const prisma = {
    profiles: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    webauthn_credentials: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    webauthn_ceremonies: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const rateLimit = { check: jest.fn() };
  prisma.$transaction.mockImplementation((work) => work(prisma));
  const encryption = {
    encrypt: jest.fn((value: string) => `encrypted:${value}`),
    decrypt: jest.fn((value: string) => value.replace('encrypted:', '')),
  };
  const generateLink = jest.fn();
  const dependencies = {
    prisma,
    rateLimit,
    encryption,
    provider: { auth: { admin: { generateLink } } },
    rp: RP,
  } as never;
  return {
    dependencies,
    prisma,
    rateLimit,
    encryption,
    generateLink,
  };
}

describe('passkey authentication ceremony [PENDING MIGRATION — NOT DEPLOYED: webauthn_ceremonies]', () => {
  const priorEncryptionKey = process.env.ENCRYPTION_KEY;

  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'test-only-passkey-hmac-key';
  });

  afterAll(() => {
    if (priorEncryptionKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = priorEncryptionKey;
  });

  it('makes unknown, disabled, and credential-less identifiers indistinguishable', async () => {
    const value = harness();
    value.rateLimit.check.mockResolvedValue({ allowed: true });
    value.prisma.profiles.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: USER_ID, tenant_id: null, status: 'disabled' },
      ])
      .mockResolvedValueOnce([
        { id: USER_ID, tenant_id: null, status: 'active' },
      ]);
    value.prisma.webauthn_credentials.findMany.mockResolvedValue([]);
    value.prisma.webauthn_ceremonies.create
      .mockResolvedValueOnce({ id: 'ceremony-1' })
      .mockResolvedValueOnce({ id: 'ceremony-2' })
      .mockResolvedValueOnce({ id: 'ceremony-3' });

    const results = [];
    for (const email of [
      'missing@example.com',
      'disabled@example.com',
      'empty@example.com',
    ]) {
      results.push(
        await beginPasskeyAuthentication(
          value.dependencies,
          { email },
          '203.0.113.10',
        ),
      );
    }

    const withoutChallenge = results.map(({ options }) => {
      const { challenge: _challenge, ...publicKey } = options.publicKey;
      return publicKey;
    });
    expect(withoutChallenge[0]).toEqual(withoutChallenge[1]);
    expect(withoutChallenge[1]).toEqual(withoutChallenge[2]);
    expect(value.prisma.webauthn_ceremonies.create.mock.calls).toHaveLength(3);
    for (const [call] of value.prisma.webauthn_ceremonies.create.mock.calls) {
      expect(call.data).toMatchObject({
        user_id: null,
        tenant_id: null,
      });
      expect(call.data.identifier_hash).not.toContain('@example.com');
      expect(call.data.network_hash).not.toContain('203.0.113.10');
    }
  });

  it('binds the owner from every credential beyond a database page without listing them (FR-009)', async () => {
    const value = harness();
    value.rateLimit.check.mockResolvedValue({ allowed: true });
    value.prisma.profiles.findUnique.mockResolvedValue({
      id: USER_ID,
      tenant_id: TENANT_ID,
      status: 'active',
    });
    value.prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    const credentials = Array.from({ length: 101 }, (_, index) => ({
      id: String(index).padStart(12, '0'),
      credential_id: Buffer.from(`credential-${index}`).toString('base64url'),
      transports: ['internal'],
    }));
    value.prisma.webauthn_credentials.findMany
      .mockResolvedValueOnce(credentials.slice(0, 100))
      .mockResolvedValueOnce(credentials.slice(100));
    value.prisma.webauthn_ceremonies.create.mockResolvedValue({
      id: CEREMONY_ID,
    });
    const result = await beginPasskeyAuthentication(
      value.dependencies,
      { userId: USER_ID },
      '203.0.113.10',
    );
    // Feature 40 FR-009: credential ids are never disclosed pre-auth.
    expect(result.options.publicKey.allowCredentials ?? []).toHaveLength(0);
    expect(value.prisma.webauthn_credentials.findMany).toHaveBeenCalledTimes(2);
    expect(
      value.prisma.webauthn_ceremonies.create.mock.calls[0][0].data,
    ).toMatchObject({ user_id: USER_ID, tenant_id: TENANT_ID });
  });

  it('never binds a compromised account (INV-AUTHZ-195) to a ceremony, even with live credentials', async () => {
    const value = harness();
    value.rateLimit.check.mockResolvedValue({ allowed: true });
    value.prisma.profiles.findUnique.mockResolvedValue({
      id: USER_ID,
      tenant_id: TENANT_ID,
      status: 'compromised',
    });
    value.prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    value.prisma.webauthn_credentials.findMany.mockResolvedValue([
      { id: '000000000001', credential_id: 'Y3JlZA', transports: ['internal'] },
    ]);
    value.prisma.webauthn_ceremonies.create.mockResolvedValue({
      id: CEREMONY_ID,
    });
    await beginPasskeyAuthentication(
      value.dependencies,
      { userId: USER_ID },
      '203.0.113.10',
    );
    expect(value.prisma.webauthn_credentials.findMany).not.toHaveBeenCalled();
    expect(
      value.prisma.webauthn_ceremonies.create.mock.calls[0][0].data,
    ).toMatchObject({ user_id: null, tenant_id: null });
  });

  it('returns 429 and does not persist a ceremony after a durable budget is exhausted', async () => {
    const value = harness();
    value.rateLimit.check
      .mockResolvedValueOnce({ allowed: false })
      .mockResolvedValueOnce({ allowed: true });

    const attempt = beginPasskeyAuthentication(
      value.dependencies,
      { email: 'target@example.com' },
      '203.0.113.11',
    );
    await expect(attempt).rejects.toBeInstanceOf(HttpException);
    await expect(attempt).rejects.toMatchObject({ status: 429 });
    expect(value.prisma.profiles.findMany).not.toHaveBeenCalled();
    expect(value.prisma.webauthn_ceremonies.create).not.toHaveBeenCalled();
  });

  it('spends one identifier budget for every spelling of one mailbox (INV-SEC-106)', async () => {
    const value = harness();
    value.rateLimit.check.mockResolvedValue({ allowed: true });
    value.prisma.profiles.findMany.mockResolvedValue([]);
    value.prisma.webauthn_ceremonies.create.mockResolvedValue({
      id: CEREMONY_ID,
    });
    const identifierKeys: string[] = [];
    for (const email of [
      'kel@school.test',
      ' ＫＥＬ@School.test ',
      'KeL@SCHOOL.TEST',
    ]) {
      value.rateLimit.check.mockClear();
      await beginPasskeyAuthentication(
        value.dependencies,
        { email },
        '203.0.113.12',
      );
      identifierKeys.push(value.rateLimit.check.mock.calls[0][0]);
    }
    expect(identifierKeys[0]).toMatch(/^passkey-auth-identifier:/);
    expect(identifierKeys[1]).toBe(identifierKeys[0]);
    expect(identifierKeys[2]).toBe(identifierKeys[0]);
  });

  it('reports an absent canonical ceremony table as a migration-aware 503', async () => {
    const value = harness();
    value.rateLimit.check.mockResolvedValue({ allowed: true });
    value.prisma.profiles.findMany.mockResolvedValue([]);
    value.prisma.webauthn_ceremonies.create.mockRejectedValue(
      Object.assign(new Error('missing canonical ceremony table'), {
        code: 'P2021',
      }),
    );

    const failure = await beginPasskeyAuthentication(
      value.dependencies,
      { email: 'unknown@example.com' },
      '203.0.113.11',
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Canonical passkey ceremonies',
      migration: '20260904170000_canonical_passkey_ceremonies.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
  });

  it('scopes credential resolution to the ceremony owner and tenant', async () => {
    const value = harness();
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      kind: 'authentication',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'pending',
      challenge: 'challenge',
      expires_at: new Date(Date.now() + 60_000),
    });
    value.prisma.webauthn_credentials.findFirst.mockResolvedValue(null);

    await expect(
      finishPasskeyAuthentication(value.dependencies, input()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(value.prisma.webauthn_credentials.findFirst).toHaveBeenCalledWith({
      where: {
        credential_id: input().credentialId,
        user_id: USER_ID,
        tenant_id: TENANT_ID,
      },
    });
    expect(value.generateLink).not.toHaveBeenCalled();
  });

  it('reports absent canonical credential columns as a migration-aware 503', async () => {
    const value = harness();
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      kind: 'authentication',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'pending',
      challenge: 'challenge',
      expires_at: new Date(Date.now() + 60_000),
    });
    value.prisma.webauthn_credentials.findFirst.mockRejectedValue(
      Object.assign(new Error('column user_handle does not exist'), {
        code: 'P2022',
      }),
    );

    const failure = await finishPasskeyAuthentication(
      value.dependencies,
      input(),
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Canonical passkey ceremonies',
      migration: '20260904170000_canonical_passkey_ceremonies.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
    expect(value.generateLink).not.toHaveBeenCalled();
  });

  it('recovers only the exact completed operation without minting another grant', async () => {
    const value = harness();
    const request = input();
    const digest = passkeyOperationDigest('authentication', request);
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      kind: 'authentication',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'complete',
      operation_digest: digest,
      credential_id: request.credentialId,
      expires_at: new Date(Date.now() + 60_000),
    });
    value.prisma.profiles.findFirst.mockResolvedValue({
      id: USER_ID,
      tenant_id: TENANT_ID,
      email: 'user@example.com',
      status: 'active',
    });
    value.prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    value.prisma.$transaction.mockImplementation(async (callback) =>
      callback({
        $queryRaw: jest.fn().mockResolvedValue([
          {
            state: 'complete',
            operation_digest: digest,
            credential_id: request.credentialId,
            exchange_token_ciphertext: 'encrypted:one-use-grant',
            exchange_lease_until: null,
            expires_at: new Date(Date.now() + 60_000),
          },
        ]),
      }),
    );

    await expect(
      finishPasskeyAuthentication(value.dependencies, request),
    ).resolves.toEqual({
      assertionVerified: true,
      exchangeTokenHash: 'one-use-grant',
      exchangeType: 'magiclink',
    });
    expect(value.encryption.decrypt).toHaveBeenCalledWith(
      'encrypted:one-use-grant',
    );
    expect(value.generateLink).not.toHaveBeenCalled();

    await expect(
      finishPasskeyAuthentication(
        value.dependencies,
        input({ signature: 'Y2hhbmdlZA' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets only one Vercel instance own provider issuance at a time', async () => {
    const value = harness();
    const request = input();
    const digest = passkeyOperationDigest('authentication', request);
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'exchange_issuing',
      operation_digest: digest,
      credential_id: request.credentialId,
      expires_at: new Date(Date.now() + 60_000),
    });
    value.prisma.profiles.findFirst.mockResolvedValue({
      id: USER_ID,
      tenant_id: TENANT_ID,
      email: 'user@example.com',
      status: 'active',
    });
    value.prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    value.prisma.$transaction.mockImplementation(async (callback) =>
      callback({
        $queryRaw: jest.fn().mockResolvedValue([
          {
            state: 'exchange_issuing',
            operation_digest: digest,
            credential_id: request.credentialId,
            exchange_token_ciphertext: null,
            exchange_lease_until: new Date(Date.now() + 30_000),
            expires_at: new Date(Date.now() + 60_000),
          },
        ]),
      }),
    );

    await expect(
      finishPasskeyAuthentication(value.dependencies, request),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(value.generateLink).not.toHaveBeenCalled();
  });
  it('claims the exchange lease only on the ceremony row of the same user and tenant', async () => {
    const value = harness();
    const request = input();
    const digest = passkeyOperationDigest('authentication', request);
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'assertion_verified',
      operation_digest: digest,
      credential_id: request.credentialId,
      expires_at: new Date(Date.now() + 60_000),
    });
    value.prisma.profiles.findFirst.mockResolvedValue({
      id: USER_ID,
      tenant_id: TENANT_ID,
      email: 'user@example.com',
      status: 'active',
    });
    value.prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    const update = jest.fn().mockRejectedValue(new Error('lease-claim-stop'));
    value.prisma.$transaction.mockImplementation(async (callback) =>
      callback({
        $queryRaw: jest.fn().mockResolvedValue([
          {
            state: 'assertion_verified',
            operation_digest: digest,
            credential_id: request.credentialId,
            exchange_token_ciphertext: null,
            exchange_lease_until: null,
            expires_at: new Date(Date.now() + 60_000),
          },
        ]),
        webauthn_ceremonies: { update },
      }),
    );

    await expect(
      finishPasskeyAuthentication(value.dependencies, request),
    ).rejects.toThrow('lease-claim-stop');
    expect(update.mock.calls[0][0].where).toEqual({
      id: CEREMONY_ID,
      kind: 'authentication',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
    });
    expect(value.generateLink).not.toHaveBeenCalled();
  });
});
