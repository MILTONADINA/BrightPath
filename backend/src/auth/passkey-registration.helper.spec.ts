/**
 * PENDING-MIGRATION-COVERAGE: webauthn_ceremonies @ 20260904170000_canonical_passkey_ceremonies.sql
 * PENDING-MIGRATION-COVERAGE: webauthn_user_handles @ 20260904170000_canonical_passkey_ceremonies.sql
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import type { VerifyPasskeyRegistrationDto } from './dto/passkey.dto';
import {
  beginPasskeyRegistration,
  finishPasskeyRegistration,
} from './passkey-registration.helper';
import {
  bytesBase64Url,
  passkeyOperationDigest,
} from './passkey-crypto.helper';

const RP = {
  rpId: 'app.brightpath.test',
  rpName: 'BrightPath',
  origins: ['https://app.brightpath.test'],
};
const USER_ID = '10000000-0000-4000-8000-000000000001';
const TENANT_ID = '20000000-0000-4000-8000-000000000002';
const CEREMONY_ID = '30000000-0000-4000-8000-000000000003';
const USER_HANDLE = bytesBase64Url(new Uint8Array(32).fill(0x42));

function input(
  overrides: Partial<VerifyPasskeyRegistrationDto> = {},
): VerifyPasskeyRegistrationDto {
  return {
    ceremonyId: CEREMONY_ID,
    credentialId: 'Y3JlZGVudGlhbA',
    clientDataJSON: 'Y2xpZW50',
    attestationObject: 'YXR0ZXN0YXRpb24',
    ...overrides,
  };
}

function harness() {
  const prisma = {
    profiles: { findFirst: jest.fn() },
    webauthn_user_handles: { upsert: jest.fn() },
    webauthn_credentials: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    webauthn_ceremonies: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((work) => work(prisma));
  return { prisma, actor: { userId: USER_ID, tenantId: TENANT_ID } };
}

describe('passkey registration ceremony [PENDING MIGRATION — NOT DEPLOYED: webauthn_ceremonies] [PENDING MIGRATION — NOT DEPLOYED: webauthn_user_handles]', () => {
  const priorEncryptionKey = process.env.ENCRYPTION_KEY;

  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'test-only-passkey-hmac-key';
  });

  afterAll(() => {
    if (priorEncryptionKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = priorEncryptionKey;
  });

  it('excludes every already-registered credential beyond a database page', async () => {
    const value = harness();
    value.prisma.profiles.findFirst.mockResolvedValue({
      id: USER_ID,
      email: 'user@example.com',
      status: 'active',
    });
    value.prisma.webauthn_user_handles.upsert.mockResolvedValue({
      user_handle: USER_HANDLE,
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
    const result = await beginPasskeyRegistration({
      prisma: value.prisma as never,
      actor: value.actor,
      input: { name: 'Laptop' },
      network: '203.0.113.20',
      rp: RP,
    });
    expect(result.options.publicKey.excludeCredentials).toHaveLength(101);
    expect(result.options.publicKey.excludeCredentials?.[100]).toMatchObject({
      id: credentials[100].credential_id,
    });
    expect(value.prisma.webauthn_credentials.findMany).toHaveBeenCalledTimes(2);
  });

  it('creates coexisting opaque ceremonies for the authenticated tenant principal', async () => {
    const value = harness();
    value.prisma.profiles.findFirst.mockResolvedValue({
      id: USER_ID,
      email: 'user@example.com',
      full_name: 'Example User',
      status: 'active',
    });
    value.prisma.webauthn_user_handles.upsert.mockResolvedValue({
      user_handle: USER_HANDLE,
    });
    value.prisma.webauthn_credentials.findMany.mockResolvedValue([]);
    value.prisma.webauthn_ceremonies.create
      .mockResolvedValueOnce({ id: 'ceremony-browser-a' })
      .mockResolvedValueOnce({ id: 'ceremony-browser-b' });

    const first = await beginPasskeyRegistration({
      prisma: value.prisma as never,
      actor: value.actor,
      input: { name: ' Laptop\u0000 ' },
      network: '203.0.113.20',
      rp: RP,
    });
    const second = await beginPasskeyRegistration({
      prisma: value.prisma as never,
      actor: value.actor,
      input: { name: 'Security key' },
      network: '203.0.113.21',
      rp: RP,
    });

    expect(first.ceremonyId).toBe('ceremony-browser-a');
    expect(second.ceremonyId).toBe('ceremony-browser-b');
    expect(first.options.publicKey.authenticatorSelection).toMatchObject({
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'required',
    });
    expect(value.prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: USER_ID, tenant_id: TENANT_ID },
      select: { id: true, email: true, full_name: true, status: true },
    });
    expect(
      value.prisma.webauthn_ceremonies.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'registration',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      user_handle: USER_HANDLE,
      credential_name: 'Laptop',
    });
    expect(
      value.prisma.webauthn_ceremonies.create.mock.calls[1][0].data,
    ).toMatchObject({ credential_name: 'Security key' });
  });

  it('rejects a missing or inactive authenticated profile', async () => {
    const value = harness();
    value.prisma.profiles.findFirst.mockResolvedValue(null);
    await expect(
      beginPasskeyRegistration({
        prisma: value.prisma as never,
        actor: value.actor,
        input: {},
        network: '203.0.113.20',
        rp: RP,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(value.prisma.webauthn_ceremonies.create).not.toHaveBeenCalled();
  });

  it('reports an absent canonical user-handle table as a migration-aware 503', async () => {
    const value = harness();
    value.prisma.profiles.findFirst.mockResolvedValue({
      id: USER_ID,
      email: 'user@example.com',
      full_name: 'Example User',
      status: 'active',
    });
    value.prisma.webauthn_user_handles.upsert.mockRejectedValue(
      Object.assign(new Error('missing canonical user-handle table'), {
        code: 'P2021',
      }),
    );

    const failure = await beginPasskeyRegistration({
      prisma: value.prisma as never,
      actor: value.actor,
      input: {},
      network: '203.0.113.20',
      rp: RP,
    }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Canonical passkey ceremonies',
      migration: '20260904170000_canonical_passkey_ceremonies.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
    expect(value.prisma.webauthn_credentials.findMany).not.toHaveBeenCalled();
  });

  it('rejects an expired ceremony before parsing attacker-controlled attestation', async () => {
    const value = harness();
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      kind: 'registration',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'pending',
      challenge: 'challenge',
      expires_at: new Date(Date.now() - 1),
    });

    await expect(
      finishPasskeyRegistration({
        prisma: value.prisma as never,
        actor: value.actor,
        input: input(),
        rp: RP,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(value.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('recovers only an exact receipt whose tenant-scoped credential still exists', async () => {
    const value = harness();
    const request = input();
    const digest = passkeyOperationDigest('registration', request);
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue({
      id: CEREMONY_ID,
      kind: 'registration',
      user_id: USER_ID,
      tenant_id: TENANT_ID,
      state: 'complete',
      operation_digest: digest,
      credential_id: request.credentialId,
      expires_at: new Date(Date.now() + 60_000),
    });
    value.prisma.webauthn_credentials.findFirst.mockResolvedValue({
      credential_id: request.credentialId,
    });

    await expect(
      finishPasskeyRegistration({
        prisma: value.prisma as never,
        actor: value.actor,
        input: request,
        rp: RP,
      }),
    ).resolves.toEqual({
      success: true,
      credentialId: request.credentialId,
      recovered: true,
    });
    expect(value.prisma.webauthn_credentials.findFirst).toHaveBeenCalledWith({
      where: {
        credential_id: request.credentialId,
        user_id: USER_ID,
        tenant_id: TENANT_ID,
      },
      select: { credential_id: true },
    });

    await expect(
      finishPasskeyRegistration({
        prisma: value.prisma as never,
        actor: value.actor,
        input: input({ credentialId: 'Y2hhbmdlZA' }),
        rp: RP,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('cannot consume another tenant or user ceremony', async () => {
    const value = harness();
    value.prisma.webauthn_ceremonies.findFirst.mockResolvedValue(null);

    await expect(
      finishPasskeyRegistration({
        prisma: value.prisma as never,
        actor: value.actor,
        input: input(),
        rp: RP,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(value.prisma.webauthn_ceremonies.findFirst).toHaveBeenCalledWith({
      where: {
        id: CEREMONY_ID,
        kind: 'registration',
        user_id: USER_ID,
        tenant_id: TENANT_ID,
      },
    });
  });
});
