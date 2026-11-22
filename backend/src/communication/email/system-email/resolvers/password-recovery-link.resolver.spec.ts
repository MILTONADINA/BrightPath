import { SystemEmailBoundaryService } from '../system-email-boundary.service';
import { SystemEmailLinkCustody } from '../system-email-link-custody.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import type {
  SystemEmailContext,
  SystemEmailEnvelope,
} from '../system-email-boundary.types';
import type { CeremonyLinkSourceRow } from './ceremony-link-resolution.helper';
import { PasswordRecoveryLinkResolver } from './password-recovery-link.resolver';
import { PasswordRecoveryLinkResolverRegistration } from './password-recovery-link.provider';

const LINK = '3f1c0a9e-1b2c-4d5e-8f90-112233445566';
const USER = '4a2b1c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const ORIGIN = 'https://portal.example.test';
const URL_RECOVERY = `${ORIGIN}/auth/recovery#token=${'A'.repeat(43)}`;
/** Fixed clock far enough ahead that the boundary's real Date.now() still sees it live. */
const NOW = Date.UTC(2031, 0, 1, 12, 0, 0);

const CONTEXT: SystemEmailContext = {
  kind: 'system',
  purpose: 'PASSWORD_RECOVERY_LINK',
  issuanceId: LINK,
};

function liveRow(): CeremonyLinkSourceRow {
  return {
    id: LINK,
    user_id: USER,
    purpose: 'RECOVERY',
    origin: ORIGIN,
    expires_at: new Date(NOW + 900_000),
    consumed_at: null,
    invalidated_at: null,
  };
}

function fixture(overrides: Partial<CeremonyLinkSourceRow> | null = {}) {
  const state = { now: NOW };
  const custody = new SystemEmailLinkCustody({ now: () => state.now });
  custody.hold(LINK, URL_RECOVERY);
  const findUnique = jest.fn(() =>
    Promise.resolve(overrides === null ? null : { ...liveRow(), ...overrides }),
  );
  const queryRaw = jest.fn(() =>
    Promise.resolve([{ email: 'identity@example.test' }]),
  );
  const resolver = new PasswordRecoveryLinkResolver({
    db: { bff_ceremony_links: { findUnique }, $queryRaw: queryRaw } as never,
    custody,
    now: () => state.now,
  });
  return { resolver, custody, findUnique, queryRaw, state };
}

/** Boundary with a live policy, so only the resolver can refuse the send. */
function boundaryWith(resolver: PasswordRecoveryLinkResolver) {
  const registry = new SystemEmailResolverRegistry();
  registry.register('PASSWORD_RECOVERY_LINK', resolver);
  const initiate = jest.fn((_envelope: SystemEmailEnvelope, _key: string) =>
    Promise.resolve({ reference: 'ref-1' }),
  );
  const reserve = jest.fn(() =>
    Promise.resolve({
      id: '22222222-2222-4222-8222-222222222222',
      issuance_id: LINK,
      scope_class: 'SYSTEM_IDENTITY_EMAIL',
      purpose: 'PASSWORD_RECOVERY_LINK',
      state: 'RESERVED',
      provider_reference: null,
    }),
  );
  const policy = {
    enabled: true,
    namespace: 'test-deployment',
    providerAccount: 'test-account',
    sender: 'identity@brightpath.test',
    maxPayloadBytes: 4096,
    approvedOrigins: [ORIGIN],
    templateVersions: ['identity-link-v1'],
    issuanceLimits: {
      windowSeconds: 3600,
      perPurpose: {
        PASSWORD_RECOVERY_LINK: 5,
        ACCOUNT_SETUP_LINK: 5,
        SIGNUP_RESUME_LINK: 5,
        SIGNUP_VERIFICATION_CODE: 5,
        ONBOARDING_VERIFICATION_CODE: 5,
      },
    },
    fingerprintKey: Buffer.alloc(32, 1),
    provider: { initiate },
    auditDenied: jest.fn(() => Promise.resolve()),
  };
  const service = new SystemEmailBoundaryService(
    {
      reserve: reserve as never,
      casToIndeterminate: jest.fn(() => Promise.resolve(true)),
      recordProviderReference: jest.fn(() => Promise.resolve()),
    },
    registry,
    () => policy,
  );
  return { service, initiate, reserve };
}

describe('PASSWORD_RECOVERY_LINK resolver', () => {
  it('resolves a live recovery row to its identity mailbox and single-use link', async () => {
    const f = fixture();
    const resolution = await f.resolver.resolve(CONTEXT);
    expect(resolution).toMatchObject({
      purpose: 'PASSWORD_RECOVERY_LINK',
      issuanceId: LINK,
      sourceId: LINK,
      generation: 0,
      admitted: true,
      recipient: 'identity@example.test',
      origin: ORIGIN,
      subject: 'Reset your BrightPath password',
      templateVersion: 'identity-link-v1',
    });
    expect(resolution?.text).toContain(URL_RECOVERY);
    expect(resolution?.expiresAt).toEqual(new Date(NOW + 900_000));
    // The identity mailbox is read from the server, never from the caller.
    expect(f.queryRaw).toHaveBeenCalledTimes(1);
  });

  it('refuses a consumed source (mutation: consumed_at guard)', async () => {
    const f = fixture({ consumed_at: new Date(NOW - 1000) });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses an expired source', async () => {
    const f = fixture({ expires_at: new Date(NOW) });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses an invalidated source', async () => {
    const f = fixture({ invalidated_at: new Date(NOW - 1000) });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a foreign purpose row replay', async () => {
    const f = fixture({ purpose: 'SETUP' });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses another purpose context and an unknown issuance', async () => {
    const f = fixture();
    await expect(
      f.resolver.resolve({ ...CONTEXT, purpose: 'ACCOUNT_SETUP_LINK' }),
    ).resolves.toBeNull();
    const unknown = fixture(null);
    await expect(unknown.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('fails closed when the held link is lost (restart or foreign process)', async () => {
    const f = fixture();
    f.custody.release(LINK);
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a link that is not on the persisted approved origin', async () => {
    const f = fixture({ origin: 'https://other.example.test' });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a non-https persisted origin', async () => {
    const f = fixture({ origin: 'http://portal.example.test' });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses when the identity mailbox is gone or ambiguous', async () => {
    for (const rows of [
      [],
      [{ email: 'a@b.test' }, { email: 'c@d.test' }],
      [{ email: 'not-an-email' }],
    ]) {
      const f = fixture();
      f.queryRaw.mockResolvedValue(rows as never);
      await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
    }
  });

  it('refuses when the source or mailbox read fails', async () => {
    const source = fixture();
    source.findUnique.mockRejectedValueOnce(new Error('db'));
    await expect(source.resolver.resolve(CONTEXT)).resolves.toBeNull();
    const mailbox = fixture();
    mailbox.queryRaw.mockRejectedValueOnce(new Error('db'));
    await expect(mailbox.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('binds the purpose to exactly one resolver at module init', () => {
    const registry = new SystemEmailResolverRegistry();
    const resolver = fixture().resolver;
    new PasswordRecoveryLinkResolverRegistration(
      registry,
      resolver,
    ).onModuleInit();
    expect(registry.get('PASSWORD_RECOVERY_LINK')).toBe(resolver);
    expect(() =>
      new PasswordRecoveryLinkResolverRegistration(
        registry,
        resolver,
      ).onModuleInit(),
    ).toThrow('SYSTEM_EMAIL_INVALID_RESOLVER');
  });

  it('sends once through the boundary for a live source', async () => {
    const f = fixture();
    const b = boundaryWith(f.resolver);
    await expect(b.service.send(CONTEXT)).resolves.toMatchObject({
      success: true,
      effectState: 'INDETERMINATE',
    });
    expect(b.initiate).toHaveBeenCalledTimes(1);
    const [envelope, idempotencyKey] = b.initiate.mock.calls[0];
    expect(envelope).toMatchObject({
      to: 'identity@example.test',
      from: 'identity@brightpath.test',
    });
    expect(envelope.text).toContain(URL_RECOVERY);
    // The stable effect id is the provider idempotency key.
    expect(idempotencyKey).toBe('22222222-2222-4222-8222-222222222222');
  });

  it('never calls the provider when the resolver refuses', async () => {
    for (const row of [
      { consumed_at: new Date(NOW) },
      { invalidated_at: new Date(NOW) },
      { expires_at: new Date(NOW - 1) },
      { purpose: 'SETUP' },
    ]) {
      const f = fixture(row);
      const b = boundaryWith(f.resolver);
      await expect(b.service.send(CONTEXT)).resolves.toMatchObject({
        success: false,
      });
      expect(b.initiate).not.toHaveBeenCalled();
      expect(b.reserve).not.toHaveBeenCalled();
    }
  });
});
