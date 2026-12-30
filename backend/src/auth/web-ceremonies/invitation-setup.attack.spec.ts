import type { Prisma } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { digestInvitationContact } from '../../identity/identity-invitation-token.helper';
import { INVITATION_REFUSAL_FLOOR_MS } from '../../identity/identity-invitation-accept.helper';
import {
  InvitationSetupCeremony,
  type InvitationSetupDeps,
} from './invitation-setup.helper';

/**
 * C17 attack tests for the invitation setup step (AUTH-011). Every principal
 * and address here is synthetic. The auth.users double evaluates the bound
 * address the way the SQL does: lower() only, no trim, ASCII-only folding (a
 * C-collation database folds nothing else), so a lookup made with the raw typed
 * address and one made with the canonical address are told apart.
 */
jest.mock('node:crypto', () => {
  const actual: typeof import('node:crypto') =
    jest.requireActual('node:crypto');
  return { ...actual, timingSafeEqual: jest.fn(actual.timingSafeEqual) };
});

const savedEnv = { ...process.env };
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'test-only-key';
  jest.mocked(timingSafeEqual).mockClear();
});
afterEach(() => {
  process.env = { ...savedEnv };
  jest.useRealTimers();
});

const TOKEN = 'c'.repeat(64);
const EMAIL = 'kim.invitee@school.example.test';
const PASSWORD = 'Correct-Horse-9x';
const EXISTING_ID = '33333333-3333-4333-8333-333333333333';
const CREATED_ID = '22222222-2222-4222-8222-222222222222';

interface Row {
  id: string;
  state: string;
  expires_at: Date;
  intended_contact_digest: string;
}
interface ProviderUser {
  id: string;
  email: string;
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

const sqlLower = (value: string): string =>
  value.replace(/[A-Z]/g, (c) => c.toLowerCase());

function setup(
  row: Row | null,
  options: {
    users?: ProviderUser[];
    clock?: () => number;
    refusalFloorMs?: number;
  } = {},
) {
  const users = [...(options.users ?? [])];
  const findUnique = jest.fn().mockResolvedValue(row);
  const upsert = jest.fn().mockResolvedValue({});
  const queryRaw = jest.fn((query: Prisma.Sql) => {
    const bound = String(query.values[0]);
    return Promise.resolve(
      users
        .filter((user) => sqlLower(user.email) === sqlLower(bound))
        .map(({ id }) => ({ id })),
    );
  });
  // The provider refuses a second account for an address it already holds.
  const createEmailPasswordSubject = jest.fn(
    (input: { email: string; password: string }) => {
      if (users.some((user) => sqlLower(user.email) === sqlLower(input.email)))
        return Promise.reject(new Error('422 email_exists'));
      users.push({ id: CREATED_ID, email: input.email });
      return Promise.resolve({ subjectId: CREATED_ID });
    },
  );
  const signals = { emit: jest.fn() };
  const db: InvitationSetupDeps['db'] = Object.assign(Object.create(null), {
    identity_invitations: { findUnique },
    profiles: { upsert },
    access_grants: { findFirst: jest.fn().mockResolvedValue(null) },
    $queryRaw: queryRaw,
  });
  const ceremony = new InvitationSetupCeremony({
    db,
    provider: { createEmailPasswordSubject },
    signals,
    now: () => Date.now(),
    successFloorMs: 0,
    ...(options.refusalFloorMs === undefined
      ? {}
      : { refusalFloorMs: options.refusalFloorMs }),
    ...(options.clock ? { monotonicNow: options.clock } : {}),
  });
  return { ceremony, upsert, queryRaw, createEmailPasswordSubject, signals };
}

const input = { token: TOKEN, contactEmail: EMAIL, newPassword: PASSWORD };

async function refusalOf(run: Promise<unknown>): Promise<unknown> {
  const error = await run.catch((e: unknown) => e);
  if (!(error instanceof DomainException)) return error;
  return {
    status: error.getStatus(),
    code: error.code,
    message: error.message,
    body: error.getResponse(),
  };
}

type Refusal = 'unknown' | 'expired' | 'consumed' | 'revoked' | 'wrong contact';
const REFUSALS: readonly Refusal[] = [
  'unknown',
  'expired',
  'consumed',
  'revoked',
  'wrong contact',
];

/** Built per test: the contact digest needs the key set in beforeEach. */
function refusalCase(reason: Refusal): [Row | null, string] {
  switch (reason) {
    case 'unknown':
      return [null, EMAIL];
    case 'expired':
      return [pending({ expires_at: new Date(Date.now() - 1_000) }), EMAIL];
    case 'consumed':
      return [pending({ state: 'consumed' }), EMAIL];
    case 'revoked':
      return [pending({ state: 'revoked' }), EMAIL];
    case 'wrong contact':
      return [pending(), 'someone.else@example.test'];
  }
}

describe('C17 invitation setup attacks (AUTH-011)', () => {
  it('AUTH-011: unknown, expired, consumed, revoked and wrong-contact refusals are one identical body', async () => {
    const bodies: unknown[] = [];
    for (const reason of REFUSALS) {
      const [row, contactEmail] = refusalCase(reason);
      const deps = setup(row, { refusalFloorMs: 0 });
      bodies.push(
        await refusalOf(deps.ceremony.complete({ ...input, contactEmail })),
      );
      expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
      expect(deps.upsert).not.toHaveBeenCalled();
    }
    expect(bodies[0]).toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_LINK_INVALID,
    });
    for (const body of bodies) expect(body).toEqual(bodies[0]);
  });

  it.each(REFUSALS)(
    'AUTH-011: the %s refusal is not answered before the invitation refusal floor (injected clock)',
    async (reason) => {
      const [row, contactEmail] = refusalCase(reason);
      jest.useFakeTimers({ now: Date.now() });
      const deps = setup(row, { clock: () => Date.now() });
      let settled = false;
      const outcome = refusalOf(
        deps.ceremony.complete({ ...input, contactEmail }),
      ).finally(() => {
        settled = true;
      });
      await jest.advanceTimersByTimeAsync(INVITATION_REFUSAL_FLOOR_MS - 1);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      expect(await outcome).toMatchObject({
        code: ErrorCode.AUTH_CEREMONY_LINK_INVALID,
      });
      expect(settled).toBe(true);
      expect(INVITATION_REFUSAL_FLOOR_MS).toBeGreaterThanOrEqual(250);
    },
  );

  it('AUTH-011: the contact digest is compared in constant time on a mismatch and on a match', async () => {
    const mismatch = setup(pending(), { refusalFloorMs: 0 });
    await mismatch.ceremony
      .complete({ ...input, contactEmail: 'someone.else@example.test' })
      .catch(() => undefined);
    expect(jest.mocked(timingSafeEqual)).toHaveBeenCalled();

    jest.mocked(timingSafeEqual).mockClear();
    const match = setup(pending(), { refusalFloorMs: 0 });
    await match.ceremony.complete(input);
    expect(jest.mocked(timingSafeEqual)).toHaveBeenCalled();
  });

  it('AUTH-011: a case/whitespace variant of the invited address is the same contact at the provider lookup, not a different one', async () => {
    const deps = setup(pending(), {
      users: [{ id: EXISTING_ID, email: EMAIL }],
    });
    await expect(
      deps.ceremony.complete({
        ...input,
        contactEmail: '  KIM.Invitee@School.Example.TEST ',
      }),
    ).resolves.toBeUndefined();
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.upsert).toHaveBeenCalledTimes(1);
    expect(deps.upsert.mock.calls[0][0]).toMatchObject({
      where: { id: EXISTING_ID },
      update: {},
    });
  });

  it('AUTH-011: a Unicode case-fold variant (KELVIN SIGN) is the same contact at the provider lookup, not a different one', async () => {
    const deps = setup(pending(), {
      users: [{ id: EXISTING_ID, email: EMAIL }],
    });
    await expect(
      deps.ceremony.complete({
        ...input,
        contactEmail: '\u212Aim.invitee@school.example.test',
      }),
    ).resolves.toBeUndefined();
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.upsert.mock.calls[0][0]).toMatchObject({
      where: { id: EXISTING_ID },
    });
  });

  it('AUTH-011: a homoglyph address (Cyrillic letter) is a different contact and is refused, creating nothing', async () => {
    const deps = setup(pending(), { refusalFloorMs: 0 });
    const body = await refusalOf(
      deps.ceremony.complete({
        ...input,
        contactEmail: 'kim.invitеe@school.example.test',
      }),
    );
    expect(body).toMatchObject({ code: ErrorCode.AUTH_CEREMONY_LINK_INVALID });
    expect(deps.queryRaw).not.toHaveBeenCalled();
    expect(deps.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'CONTACT_MISMATCH' }),
    );
  });
});
