import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  digestInvitationContact,
  hashInvitationToken,
} from '../../identity/identity-invitation-token.helper';
import { InvitationSetupCeremony } from './invitation-setup.helper';

// The contact and token digests derive from the purpose key root.
const savedEnv = { ...process.env };
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'test-only-key';
});
afterEach(() => {
  process.env = { ...savedEnv };
});

const TOKEN = 'a'.repeat(64);
const OTHER_TOKEN = 'b'.repeat(64);
const EMAIL = 'invitee@school.example';
const PASSWORD = 'Correct-Horse-9x';

interface Row {
  id: string;
  state: string;
  expires_at: Date;
  intended_contact_digest: string;
}

function pending(overrides: Partial<Row> = {}): Row {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    state: 'pending',
    expires_at: new Date(Date.now() + 3_600_000),
    intended_contact_digest: digestInvitationContact(EMAIL),
    ...overrides,
  };
}

function setup(row: Row | null, options: { existing?: string[] } = {}) {
  const findUnique = jest.fn().mockResolvedValue(row);
  const upsert = jest.fn().mockResolvedValue({});
  const queryRaw = jest
    .fn()
    .mockImplementation(async () =>
      (options.existing ?? []).map((id) => ({ id })),
    );
  const createEmailPasswordSubject = jest
    .fn()
    .mockResolvedValue({ subjectId: '22222222-2222-4222-8222-222222222222' });
  const signals = { emit: jest.fn() };
  const ceremony = new InvitationSetupCeremony({
    db: {
      identity_invitations: { findUnique },
      profiles: { upsert },
      $queryRaw: queryRaw,
    } as never,
    provider: { createEmailPasswordSubject },
    signals,
    now: () => Date.now(),
    refusalFloorMs: 0,
  });
  return {
    ceremony,
    findUnique,
    upsert,
    queryRaw,
    createEmailPasswordSubject,
    signals,
  };
}

const input = { token: TOKEN, contactEmail: EMAIL, newPassword: PASSWORD };

async function codeOf(run: Promise<unknown>): Promise<string | undefined> {
  const error = await run.catch((e: unknown) => e);
  return error instanceof DomainException ? error.code : undefined;
}

describe('InvitationSetupCeremony (OWNER-INVITE-001)', () => {
  it('creates the provider subject and its tenant-less profile for a live invitation', async () => {
    const deps = setup(pending());
    await deps.ceremony.complete(input);

    expect(deps.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { token_hash: hashInvitationToken(TOKEN) },
      }),
    );
    expect(deps.createEmailPasswordSubject).toHaveBeenCalledWith({
      email: EMAIL,
      password: PASSWORD,
    });
    expect(deps.upsert).toHaveBeenCalledWith({
      where: { id: '22222222-2222-4222-8222-222222222222' },
      update: {},
      create: {
        id: '22222222-2222-4222-8222-222222222222',
        tenant_id: null,
        email: EMAIL,
        email_verified: true,
        status: 'active',
      },
    });
    expect(deps.signals.emit).not.toHaveBeenCalled();
  });

  it('matches the typed address case-insensitively and trims it', async () => {
    const deps = setup(pending());
    await deps.ceremony.complete({
      ...input,
      contactEmail: '  INVITEE@School.Example ',
    });
    expect(deps.createEmailPasswordSubject).toHaveBeenCalledWith({
      email: EMAIL,
      password: PASSWORD,
    });
  });

  it('an existing subject sets nothing and answers exactly like a created one', async () => {
    const deps = setup(pending(), {
      existing: ['33333333-3333-4333-8333-333333333333'],
    });
    await expect(deps.ceremony.complete(input)).resolves.toBeUndefined();
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.upsert).not.toHaveBeenCalled();
  });

  it('a provider failure is the one generic unavailable error', async () => {
    const deps = setup(pending());
    deps.createEmailPasswordSubject.mockRejectedValueOnce(
      new Error('go_true: 422 already registered invitee@school.example'),
    );
    const error = await deps.ceremony.complete(input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
    expect((error as DomainException).message).not.toContain('school.example');
    expect(deps.upsert).not.toHaveBeenCalled();
  });

  it('an expired invitation is refused generically and creates nothing', async () => {
    const deps = setup(pending({ expires_at: new Date(Date.now() - 1_000) }));
    await expect(codeOf(deps.ceremony.complete(input))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_LINK_INVALID,
    );
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'EXPIRED' }),
    );
  });

  it('a revoked invitation is refused generically and creates nothing', async () => {
    const deps = setup(pending({ state: 'revoked' }));
    await expect(codeOf(deps.ceremony.complete(input))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_LINK_INVALID,
    );
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'REVOKED' }),
    );
  });

  it('a consumed invitation is refused generically', async () => {
    const deps = setup(pending({ state: 'consumed' }));
    await expect(codeOf(deps.ceremony.complete(input))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_LINK_INVALID,
    );
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'CONSUMED' }),
    );
  });

  it('an unknown token is refused generically', async () => {
    const deps = setup(null);
    await expect(
      codeOf(deps.ceremony.complete({ ...input, token: OTHER_TOKEN })),
    ).resolves.toBe(ErrorCode.AUTH_CEREMONY_LINK_INVALID);
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
  });

  it('an address other than the invited one is refused generically and never creates', async () => {
    const deps = setup(pending());
    await expect(
      codeOf(
        deps.ceremony.complete({
          ...input,
          contactEmail: 'attacker@example.org',
        }),
      ),
    ).resolves.toBe(ErrorCode.AUTH_CEREMONY_LINK_INVALID);
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'CONTACT_MISMATCH' }),
    );
  });

  it('rejects a malformed token and a password the policy refuses before any read', async () => {
    const deps = setup(pending());
    await expect(
      codeOf(deps.ceremony.complete({ ...input, token: 'not-a-token' })),
    ).resolves.toBe(ErrorCode.AUTH_CEREMONY_LINK_INVALID);
    await expect(
      codeOf(deps.ceremony.complete({ ...input, newPassword: 'short' })),
    ).resolves.toBe(ErrorCode.AUTH_PASSWORD_POLICY_REJECTED);
    expect(deps.findUnique).not.toHaveBeenCalled();
  });

  it('a storage failure on the invitation read is the generic unavailable error', async () => {
    const deps = setup(pending());
    deps.findUnique.mockRejectedValueOnce(new Error('connection reset'));
    await expect(codeOf(deps.ceremony.complete(input))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
  });

  it('never puts the address or the token in a signal', async () => {
    const deps = setup(pending({ state: 'revoked' }));
    await deps.ceremony.complete(input).catch(() => undefined);
    const emitted = JSON.stringify(deps.signals.emit.mock.calls);
    expect(emitted).not.toContain(EMAIL);
    expect(emitted).not.toContain(TOKEN);
  });
});
