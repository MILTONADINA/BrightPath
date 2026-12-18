/**
 * PENDING-MIGRATION-COVERAGE: webauthn_ceremonies @ 20260904170000_canonical_passkey_ceremonies.sql
 * PENDING-MIGRATION-COVERAGE: webauthn_user_handles @ 20260904170000_canonical_passkey_ceremonies.sql
 */
import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { EncryptionService } from '../common/encryption.service';
import { PasskeyService } from './passkey.service';
import {
  bytesBase64Url,
  passkeyOperationDigest,
} from './passkey-crypto.helper';
import {
  RP,
  CHALLENGE,
  fixture,
  registrationInput,
  authenticationInput,
} from '../../test/support/passkey-authenticator-fixture';

const USER = '10000000-0000-4000-8000-000000000001';
const TENANT = '20000000-0000-4000-8000-000000000002';
const actor = { userId: USER, tenantId: TENANT };

async function harness(
  kind: 'registration' | 'authentication' = 'authentication',
) {
  const authenticator = await fixture();
  const registration = registrationInput(
    authenticator.credentialId,
    authenticator.rpHash,
    authenticator.publicKey,
  );
  const authentication = await authenticationInput({
    privateKey: authenticator.pair.privateKey,
    credentialId: authenticator.credentialId,
    rpHash: authenticator.rpHash,
  });
  const input = kind === 'registration' ? registration : authentication;
  const row = {
    id: input.ceremonyId,
    kind,
    state: 'pending',
    user_id: USER,
    tenant_id: TENANT,
    challenge: CHALLENGE,
    expires_at: new Date(Date.now() + 60_000),
    user_handle: bytesBase64Url(new Uint8Array(32).fill(7)),
    credential_name: 'Laptop',
    operation_digest: null,
    credential_id: null,
    exchange_token_ciphertext: null,
    exchange_lease_until: null,
  };
  const credential = {
    id: '40000000-0000-4000-8000-000000000004',
    credential_id: authentication.credentialId,
    public_key: bytesBase64Url(authenticator.publicKey),
    public_key_format: 'cose_v1',
    user_handle: row.user_handle,
    user_id: USER,
    tenant_id: TENANT,
    counter: 1n,
    transports: ['internal'],
  };
  const profile = {
    id: USER,
    tenant_id: TENANT,
    status: 'active',
    email: 'user@example.test',
    full_name: 'Example',
  };
  const prisma = {
    profiles: {
      findFirst: jest.fn().mockResolvedValue(profile),
      findUnique: jest.fn().mockResolvedValue(profile),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    webauthn_user_handles: {
      upsert: jest.fn().mockResolvedValue({ user_handle: row.user_handle }),
    },
    webauthn_credentials: {
      findFirst: jest.fn().mockImplementation(async () => ({ ...credential })),
      findMany: jest.fn().mockResolvedValue([credential]),
      create: jest.fn().mockImplementation(async ({ data }) => ({
        id: credential.id,
        ...data,
      })),
      updateMany: jest.fn().mockImplementation(async ({ data }) => {
        Object.assign(credential, data);
        return { count: 1 };
      }),
    },
    webauthn_ceremonies: {
      findFirst: jest.fn().mockImplementation(async () => ({ ...row })),
      create: jest.fn().mockResolvedValue({ id: row.id }),
      update: jest
        .fn()
        .mockImplementation(async ({ data }) => Object.assign(row, data)),
      updateMany: jest.fn().mockImplementation(async ({ data }) => {
        Object.assign(row, data);
        return { count: 1 };
      }),
    },
    $queryRaw: jest
      .fn()
      .mockImplementation(async () => [
        { ...row, counter: credential.counter },
      ]),
    $transaction: jest.fn(),
  };
  // Executes the real transaction callbacks; not a PostgreSQL rollback/locking proof.
  prisma.$transaction.mockImplementation(async (work) => work(prisma));
  const generateLink = jest.fn().mockResolvedValue({
    data: { properties: { hashed_token: 'one-purpose-grant' } },
    error: null,
  });
  const rateLimit = { check: jest.fn().mockResolvedValue({ allowed: true }) };
  const encryption = new EncryptionService();
  const service = new PasskeyService(
    prisma as never,
    rateLimit as never,
    encryption,
    { auth: { admin: { generateLink } } } as never,
  );
  return {
    service,
    prisma,
    row,
    credential,
    generateLink,
    encryption,
    registration,
    authentication,
    rateLimit,
  };
}

describe('real-signature passkey commit boundary [PENDING MIGRATION — NOT DEPLOYED: webauthn_ceremonies] [PENDING MIGRATION — NOT DEPLOYED: webauthn_user_handles]', () => {
  const names = [
    'FRONTEND_URL',
    'WEBAUTHN_RP_ID',
    'WEBAUTHN_ORIGIN',
    'ENCRYPTION_KEY',
  ] as const;
  const previous = new Map(names.map((name) => [name, process.env[name]]));
  beforeAll(() => {
    process.env.FRONTEND_URL = RP.origins[0];
    process.env.WEBAUTHN_RP_ID = RP.rpId;
    process.env.WEBAUTHN_ORIGIN = RP.origins[0];
    process.env.ENCRYPTION_KEY = 'test-only-passkey-commit-encryption-key';
  });
  afterAll(() => {
    for (const name of names) {
      const value = previous.get(name);
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it('commits a verified credential and recovers the exact registration without creating another', async () => {
    const h = await harness('registration');
    await expect(
      h.service.verifyRegistration(actor, h.registration),
    ).resolves.toEqual({
      success: true,
      credentialId: h.registration.credentialId,
    });
    expect(h.prisma.webauthn_credentials.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: USER,
        tenant_id: TENANT,
        credential_id: h.registration.credentialId,
        user_handle: h.row.user_handle,
        public_key: h.credential.public_key,
        public_key_format: 'cose_v1',
        counter: 0n,
      }),
    });
    expect(h.row).toMatchObject({
      state: 'complete',
      operation_digest: passkeyOperationDigest('registration', h.registration),
    });
    // The completion write is bound to the locked ceremony's owner and tenant
    // (the backend bypasses RLS), not to the caller-supplied ceremony id alone.
    expect(h.prisma.webauthn_ceremonies.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: h.row.id, user_id: USER, tenant_id: TENANT },
      }),
    );
    expect(h.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    await expect(
      h.service.verifyRegistration(actor, h.registration),
    ).resolves.toMatchObject({ recovered: true });
    expect(h.prisma.webauthn_credentials.create).toHaveBeenCalledTimes(1);
  });

  it('advances the signed counter, seals an encrypted grant and reuses only that exact receipt', async () => {
    const h = await harness();
    const result = {
      assertionVerified: true,
      exchangeTokenHash: 'one-purpose-grant',
      exchangeType: 'magiclink',
    };
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).resolves.toEqual(result);
    expect(h.prisma.webauthn_credentials.updateMany).toHaveBeenCalledWith({
      where: {
        id: h.credential.id,
        user_id: USER,
        tenant_id: TENANT,
        counter: 1n,
      },
      data: expect.objectContaining({ counter: 2n }),
    });
    expect(h.row).toMatchObject({
      state: 'complete',
      operation_digest: passkeyOperationDigest(
        'authentication',
        h.authentication,
      ),
    });
    const stored =
      h.prisma.webauthn_ceremonies.updateMany.mock.calls.at(-1)![0];
    expect(stored.where).toMatchObject({
      user_id: USER,
      tenant_id: TENANT,
      state: 'exchange_issuing',
      exchange_owner: expect.any(String),
    });
    expect(stored.data.exchange_token_ciphertext).not.toContain(
      'one-purpose-grant',
    );
    expect(h.encryption.decrypt(stored.data.exchange_token_ciphertext)).toBe(
      'one-purpose-grant',
    );
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).resolves.toEqual(result);
    expect(h.generateLink).toHaveBeenCalledTimes(1);
    expect(h.generateLink).toHaveBeenCalledWith({
      type: 'magiclink',
      email: 'user@example.test',
    });
    expect(h.prisma.webauthn_credentials.updateMany).toHaveBeenCalledTimes(1);
  });

  it.each(['counter', 'ceremony'] as const)(
    'does not issue a grant after a lost %s compare-and-set',
    async (boundary) => {
      const h = await harness();
      const write =
        boundary === 'counter'
          ? h.prisma.webauthn_credentials.updateMany
          : h.prisma.webauthn_ceremonies.updateMany;
      write.mockResolvedValueOnce({ count: 0 });
      await expect(
        h.service.verifyAuthentication(h.authentication),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(h.generateLink).not.toHaveBeenCalled();
    },
  );

  it.each(['resolved error', 'missing token', 'rejection'] as const)(
    'fails closed on provider %s without a completed receipt',
    async (failure) => {
      const h = await harness();
      if (failure === 'rejection')
        h.generateLink.mockRejectedValue(new Error('provider unavailable'));
      else
        h.generateLink.mockResolvedValue({
          data: {
            properties: {
              hashed_token:
                failure === 'missing token' ? undefined : 'invalid-grant',
            },
          },
          error: failure === 'resolved error' ? new Error('denied') : null,
        });
      await expect(
        h.service.verifyAuthentication(h.authentication),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(h.row.state).toBe('exchange_issuing');
      expect(h.row.exchange_token_ciphertext).toBeNull();
    },
  );

  it('does not return an issued grant if durable receipt completion loses ownership', async () => {
    const h = await harness();
    const write = h.prisma.webauthn_ceremonies.updateMany;
    const advance = write.getMockImplementation()!;
    write.mockImplementationOnce(advance).mockResolvedValueOnce({ count: 0 });
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.generateLink).toHaveBeenCalledTimes(1);
    expect(h.row.state).toBe('exchange_issuing');
  });

  it('revalidates a disabled principal before provider issuance', async () => {
    const h = await harness();
    h.prisma.profiles.findFirst.mockResolvedValue({
      status: 'disabled',
      email: 'user@example.test',
      tenant_id: TENANT,
    });
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it('rejects a modified signed assertion before any state transition', async () => {
    const h = await harness();
    await expect(
      h.service.verifyAuthentication({ ...h.authentication, signature: 'AA' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it.each(['P2002', 'database unavailable'])(
    'rejects a registration write failure: %s',
    async (code) => {
      const h = await harness('registration');
      h.prisma.webauthn_credentials.create.mockRejectedValue(
        Object.assign(new Error('write failed'), { code }),
      );
      await expect(
        h.service.verifyRegistration(actor, h.registration),
      ).rejects.toBeInstanceOf(
        code === 'P2002' ? ConflictException : ServiceUnavailableException,
      );
      expect(h.prisma.webauthn_ceremonies.update).not.toHaveBeenCalled();
    },
  );

  it('rejects attestation bytes for a different credential before writing', async () => {
    const h = await harness('registration');
    await expect(
      h.service.verifyRegistration(actor, {
        ...h.registration,
        credentialId: 'AA',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns ownerless options for an inactive tenant without reading its credentials', async () => {
    const h = await harness();
    h.prisma.tenants.findUnique.mockResolvedValue({
      status: 'suspended',
      is_active: false,
    });
    await expect(
      h.service.authenticationOptions({ userId: USER }, '203.0.113.1'),
    ).resolves.toMatchObject({
      options: { publicKey: { allowCredentials: [] } },
    });
    expect(h.prisma.webauthn_credentials.findMany).not.toHaveBeenCalled();
    expect(h.prisma.webauthn_ceremonies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ user_id: null, tenant_id: null }),
      }),
    );
  });

  it('rejects a ceremony expired before authentication verification', async () => {
    const h = await harness();
    h.row.expires_at = new Date(0);
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.prisma.webauthn_credentials.findFirst).not.toHaveBeenCalled();
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it('rejects a counter changed while the signed assertion was being verified', async () => {
    const h = await harness();
    h.prisma.$queryRaw.mockResolvedValueOnce([{ ...h.row, counter: 2n }]);
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.prisma.webauthn_credentials.updateMany).not.toHaveBeenCalled();
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it('rejects an exchange that returns to an ineligible state under its lock', async () => {
    const h = await harness();
    const query = h.prisma.$queryRaw.getMockImplementation()!;
    h.prisma.$queryRaw
      .mockImplementationOnce(query)
      .mockImplementationOnce(async () => [{ ...h.row, state: 'pending' }]);
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it('uses the configured RP and actor for both option ceremonies', async () => {
    const h = await harness();
    await expect(
      h.service.registrationOptions(actor, { name: 'Laptop' }, '203.0.113.1'),
    ).resolves.toMatchObject({
      options: { publicKey: { rp: { id: RP.rpId } } },
    });
    await expect(
      h.service.authenticationOptions({ userId: USER }, '203.0.113.1'),
    ).resolves.toMatchObject({
      options: { publicKey: { rpId: RP.rpId, userVerification: 'required' } },
    });
    expect(h.rateLimit.check).toHaveBeenCalledTimes(2);
    expect(h.prisma.webauthn_ceremonies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ user_id: USER, tenant_id: TENANT }),
      }),
    );
  });

  it.each([
    ['missing row', null, BadRequestException],
    ['expired', { expires_at: new Date(0) }, BadRequestException],
    ['consumed', { state: 'abandoned' }, BadRequestException],
    ['missing handle', { user_handle: null }, ServiceUnavailableException],
    ['changed challenge', { challenge: 'different' }, ConflictException],
    ['conflicting completion', { state: 'complete' }, ConflictException],
  ] as const)(
    'rechecks a registration under its lock: %s',
    async (_name, mutation, failure) => {
      const h = await harness('registration');
      h.prisma.$queryRaw.mockResolvedValueOnce(
        mutation === null ? [] : [{ ...h.row, ...mutation }],
      );
      await expect(
        h.service.verifyRegistration(actor, h.registration),
      ).rejects.toBeInstanceOf(failure);
      expect(h.prisma.webauthn_credentials.create).not.toHaveBeenCalled();
      expect(h.prisma.webauthn_ceremonies.update).not.toHaveBeenCalled();
    },
  );

  it('recovers an exact registration completed while signature verification was in flight', async () => {
    const h = await harness('registration');
    h.prisma.$queryRaw.mockResolvedValueOnce([
      {
        ...h.row,
        state: 'complete',
        credential_id: h.registration.credentialId,
        operation_digest: passkeyOperationDigest(
          'registration',
          h.registration,
        ),
      },
    ]);
    await expect(
      h.service.verifyRegistration(actor, h.registration),
    ).resolves.toMatchObject({ recovered: true });
    expect(h.prisma.webauthn_credentials.create).not.toHaveBeenCalled();
  });

  it('does not recover a completed registration whose credential has been removed', async () => {
    const h = await harness('registration');
    await h.service.verifyRegistration(actor, h.registration);
    h.prisma.webauthn_credentials.findFirst.mockResolvedValue(null);
    await expect(
      h.service.verifyRegistration(actor, h.registration),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.prisma.webauthn_credentials.create).toHaveBeenCalledTimes(1);
  });

  it('does not mint another grant for a completed receipt with missing ciphertext', async () => {
    const h = await harness();
    await h.service.verifyAuthentication(h.authentication);
    h.row.exchange_token_ciphertext = null;
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.generateLink).toHaveBeenCalledTimes(1);
  });

  it('does not issue a grant if the locked exchange ceremony disappears', async () => {
    const h = await harness();
    const query = h.prisma.$queryRaw.getMockImplementation()!;
    h.prisma.$queryRaw.mockImplementationOnce(query).mockResolvedValueOnce([]);
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it('rejects invalid stored counters before consuming a signed assertion', async () => {
    const h = await harness();
    h.credential.counter = -1n;
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it('reports principal-read outages as unavailable rather than issuing a grant', async () => {
    const h = await harness();
    h.prisma.profiles.findFirst.mockRejectedValue(
      new Error('database unavailable'),
    );
    await expect(
      h.service.verifyAuthentication(h.authentication),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.generateLink).not.toHaveBeenCalled();
  });

  it.each([{}, { userId: USER, email: 'user@example.test' }])(
    'rejects absent or ambiguous identifier inputs before attempt reservation: %j',
    async (input) => {
      const h = await harness();
      await expect(
        h.service.authenticationOptions(input, '203.0.113.1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(h.rateLimit.check).not.toHaveBeenCalled();
      expect(h.prisma.webauthn_ceremonies.create).not.toHaveBeenCalled();
    },
  );

  it('reports option lookup outages without creating an ownerless success', async () => {
    const h = await harness();
    h.prisma.profiles.findUnique.mockRejectedValue(
      new Error('database unavailable'),
    );
    await expect(
      h.service.authenticationOptions({ userId: USER }, '203.0.113.1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.prisma.webauthn_ceremonies.create).not.toHaveBeenCalled();
  });
});
