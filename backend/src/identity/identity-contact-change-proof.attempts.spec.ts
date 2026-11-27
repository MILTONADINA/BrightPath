import * as crypto from './identity-contact-change-crypto.helper';
import {
  digestContact,
  hashContactCode,
} from './identity-contact-change-crypto.helper';
import {
  proveNewChannel,
  proveOldChannel,
} from './identity-contact-change-proof.helper';

/**
 * INV-SEC-083 regression: concurrent wrong guesses must each spend one attempt.
 * The fake table applies every `where` predicate atomically, like PostgreSQL
 * row-level UPDATE, and every read waits until the whole wave has read, so all
 * requests start from the same attempt count and version (the race window).
 */
const LIMIT = 3;
const WAVE = 6;
const ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: String(LIMIT),
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};
const NOW = new Date('2024-06-01T00:00:00.000Z');
const ctx = {
  tenantId: 'tenant-1',
  principalId: 'user-1',
  sessionId: 'sess-1',
  now: NOW,
};
const CONTACT = 'new@example.test';
const RIGHT = '111111';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want && typeof want === 'object' && 'lt' in want) {
      return (row[key] as number) < (want as { lt: number }).lt;
    }
    return row[key] === want;
  });
}

function apply(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    row[key] =
      value && typeof value === 'object' && 'increment' in value
        ? (row[key] as number) + (value as { increment: number }).increment
        : value;
  }
}

function table(initial: Row, readers: number) {
  const stored: Row = { ...initial };
  let waiting: Array<() => void> = [];
  const barrier = () =>
    new Promise<void>((resolve) => {
      waiting.push(resolve);
      if (waiting.length >= readers) {
        waiting.forEach((release) => release());
        waiting = [];
      }
    });
  const write = ({ where, data }: { where: Row; data: Row }) => {
    if (!matches(stored, where)) return 0;
    apply(stored, data);
    return 1;
  };
  const changes = {
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      const snapshot = matches(stored, where) ? { ...stored } : null;
      await barrier();
      return snapshot;
    }),
    updateMany: jest.fn(async (args: { where: Row; data: Row }) => ({
      count: write(args),
    })),
    updateManyAndReturn: jest.fn(async (args: { where: Row; data: Row }) =>
      write(args) === 1 ? [{ ...stored }] : [],
    ),
  };
  return { stored, db: { identity_contact_changes: changes } };
}

function openRow(over: Row = {}): Row {
  return {
    id: 'chg-1',
    tenant_id: 'tenant-1',
    principal_id: 'user-1',
    channel: 'email',
    state: 'open',
    old_proof_method: 'code',
    operator_id: null,
    new_contact_digest: digestContact('email', CONTACT),
    request_digest: 'req',
    old_code_hash: hashContactCode('chg-1', 'old', RIGHT),
    new_code_hash: hashContactCode('chg-1', 'new', RIGHT),
    old_code_attempts: 0,
    new_code_attempts: 0,
    expires_at: new Date('2024-06-02T00:00:00.000Z'),
    version: 1,
    ...over,
  };
}

const guesses = () =>
  Array.from({ length: WAVE }, (_, i) => String(200000 + i));

beforeAll(() => {
  Object.assign(process.env, ENV);
});

afterEach(() => jest.restoreAllMocks());

describe('contact-change proof attempts under a concurrent wave (INV-SEC-083)', () => {
  it('spends one old-leg attempt per concurrent wrong guess and evaluates no more than the limit', async () => {
    const { stored, db } = table(openRow(), WAVE);
    const compare = jest.spyOn(crypto, 'hashContactCode');
    const deps = { prisma: db as never, ports: {} as never };
    const results = await Promise.allSettled(
      guesses().map((code) =>
        proveOldChannel(deps, ctx, 'chg-1', { code } as never),
      ),
    );
    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(compare.mock.calls.filter(([, leg]) => leg === 'old')).toHaveLength(
      LIMIT,
    );
    expect(stored.old_code_attempts).toBe(LIMIT);
    expect(stored.state).toBe('cancelled');
    expect(stored.old_code_hash).toBeNull();
  });

  it('spends one new-leg attempt per concurrent wrong guess and evaluates no more than the limit', async () => {
    const { stored, db } = table(
      openRow({ state: 'old_proven', old_code_hash: null }),
      WAVE,
    );
    const compare = jest.spyOn(crypto, 'hashContactCode');
    const deps = { prisma: db as never, ports: {} as never };
    const results = await Promise.allSettled(
      guesses().map((code) =>
        proveNewChannel(deps, ctx, 'chg-1', {
          code,
          new_contact: CONTACT,
        } as never),
      ),
    );
    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(compare.mock.calls.filter(([, leg]) => leg === 'new')).toHaveLength(
      LIMIT,
    );
    expect(stored.new_code_attempts).toBe(LIMIT);
    expect(stored.state).toBe('cancelled');
  });

  it('still accepts the right code on the last remaining attempt', async () => {
    const { stored, db } = table(openRow({ old_code_attempts: LIMIT - 1 }), 1);
    const deps = { prisma: db as never, ports: {} as never };
    await expect(
      proveOldChannel(deps, ctx, 'chg-1', { code: RIGHT } as never),
    ).resolves.toMatchObject({ state: 'old_proven' });
    expect(stored.old_code_attempts).toBe(LIMIT);
    expect(stored.old_code_hash).toBeNull();
  });

  it('refuses the right code once the attempts are spent, without comparing it', async () => {
    const { stored, db } = table(openRow({ old_code_attempts: LIMIT }), 1);
    const compare = jest.spyOn(crypto, 'hashContactCode');
    const deps = { prisma: db as never, ports: {} as never };
    await expect(
      proveOldChannel(deps, ctx, 'chg-1', { code: RIGHT } as never),
    ).rejects.toMatchObject({
      response: { code: 'IDENTITY.CONTACT_CHANGE.REFUSED' },
    });
    expect(compare.mock.calls.filter(([, leg]) => leg === 'old')).toHaveLength(
      0,
    );
    expect(stored.state).toBe('cancelled');
  });
});
