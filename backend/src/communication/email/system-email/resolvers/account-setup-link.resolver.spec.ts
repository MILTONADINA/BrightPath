import { SystemEmailBoundaryService } from '../system-email-boundary.service';
import { SystemEmailLinkCustody } from '../system-email-link-custody.helper';
import { SystemEmailResolverRegistry } from '../system-email-resolver.registry';
import type {
  SystemEmailContext,
  SystemEmailEnvelope,
} from '../system-email-boundary.types';
import type { CeremonyLinkSourceRow } from './ceremony-link-resolution.helper';
import { AccountSetupLinkResolver } from './account-setup-link.resolver';
import { AccountSetupLinkResolverRegistration } from './account-setup-link.provider';

const LINK = '7c4d2e1f-3b5a-4c6d-9f70-122334455667';
const USER = '8d5e3f2a-4c6b-4d7e-8a91-233445566778';
const ORIGIN = 'https://portal.example.test';
const URL_SETUP = `${ORIGIN}/auth/setup#token=${'B'.repeat(43)}`;
/** Fixed clock far enough ahead that the boundary's real Date.now() still sees it live. */
const NOW = Date.UTC(2031, 0, 1, 12, 0, 0);

const CONTEXT: SystemEmailContext = {
  kind: 'system',
  purpose: 'ACCOUNT_SETUP_LINK',
  issuanceId: LINK,
};

function liveRow(): CeremonyLinkSourceRow {
  return {
    id: LINK,
    user_id: USER,
    purpose: 'SETUP',
    origin: ORIGIN,
    expires_at: new Date(NOW + 900_000),
    consumed_at: null,
    invalidated_at: null,
  };
}

function fixture(overrides: Partial<CeremonyLinkSourceRow> | null = {}) {
  const state = { now: NOW };
  const custody = new SystemEmailLinkCustody({ now: () => state.now });
  custody.hold(LINK, URL_SETUP);
  const findUnique = jest.fn(() =>
    Promise.resolve(overrides === null ? null : { ...liveRow(), ...overrides }),
  );
  const queryRaw = jest.fn(() =>
    Promise.resolve([{ email: 'invitee@example.test' }]),
  );
  const resolver = new AccountSetupLinkResolver({
    db: { bff_ceremony_links: { findUnique }, $queryRaw: queryRaw } as never,
    custody,
    now: () => state.now,
  });
  return { resolver, custody, findUnique, queryRaw, state };
}

/** Boundary with a live policy, so only the resolver can refuse the send. */
function boundaryWith(resolver: AccountSetupLinkResolver) {
  const registry = new SystemEmailResolverRegistry();
  registry.register('ACCOUNT_SETUP_LINK', resolver);
  const initiate = jest.fn((_envelope: SystemEmailEnvelope, _key: string) =>
    Promise.resolve({ reference: 'ref-2' }),
  );
  const reserve = jest.fn(() =>
    Promise.resolve({
      id: '33333333-3333-4333-8333-333333333333',
      issuance_id: LINK,
      scope_class: 'SYSTEM_IDENTITY_EMAIL',
      purpose: 'ACCOUNT_SETUP_LINK',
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

describe('ACCOUNT_SETUP_LINK resolver', () => {
  it('resolves a live setup row to the invited identity and single-use link', async () => {
    const f = fixture();
    const resolution = await f.resolver.resolve(CONTEXT);
    expect(resolution).toMatchObject({
      purpose: 'ACCOUNT_SETUP_LINK',
      issuanceId: LINK,
      sourceId: LINK,
      generation: 0,
      admitted: true,
      recipient: 'invitee@example.test',
      origin: ORIGIN,
      subject: 'Set your BrightPath password',
      templateVersion: 'identity-link-v1',
    });
    expect(resolution?.text).toContain(URL_SETUP);
    expect(resolution?.text).toContain('set the password');
    // The invited mailbox is read from the server, never from the caller.
    expect(f.queryRaw).toHaveBeenCalledTimes(1);
  });

  it('refuses a foreign purpose row replay (mutation: ceremony purpose guard)', async () => {
    const f = fixture({ purpose: 'RECOVERY' });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses an expired source', async () => {
    const f = fixture({ expires_at: new Date(NOW) });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses a consumed source', async () => {
    const f = fixture({ consumed_at: new Date(NOW - 1000) });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses an invalidated source', async () => {
    const f = fixture({ invalidated_at: new Date(NOW - 1000) });
    await expect(f.resolver.resolve(CONTEXT)).resolves.toBeNull();
  });

  it('refuses another purpose context and an unknown issuance', async () => {
    const f = fixture();
    await expect(
      f.resolver.resolve({ ...CONTEXT, purpose: 'PASSWORD_RECOVERY_LINK' }),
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
      [{ email: null }],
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
    new AccountSetupLinkResolverRegistration(registry, resolver).onModuleInit();
    expect(registry.get('ACCOUNT_SETUP_LINK')).toBe(resolver);
    expect(() =>
      new AccountSetupLinkResolverRegistration(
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
      to: 'invitee@example.test',
      from: 'identity@brightpath.test',
    });
    expect(envelope.text).toContain(URL_SETUP);
    // The stable effect id is the provider idempotency key.
    expect(idempotencyKey).toBe('33333333-3333-4333-8333-333333333333');
  });

  it('never calls the provider when the resolver refuses', async () => {
    for (const row of [
      { consumed_at: new Date(NOW) },
      { invalidated_at: new Date(NOW) },
      { expires_at: new Date(NOW - 1) },
      { purpose: 'RECOVERY' },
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
