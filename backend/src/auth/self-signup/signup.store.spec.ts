import { Prisma } from '@prisma/client';
import { SignupStore } from './signup.store';
import { SignupPrismaDatabase } from './signup-prisma.database';
import { PrismaService } from '../../prisma/prisma.service';
import {
  address,
  challengeId,
  email,
  otherId,
  registration,
  registrationId,
  subjectId,
} from './signup.spec-helper';
import { SignupCrypto } from './signup-crypto.helper';

const policy = {
  version: 'practice-v1',
  challenge_ttl_seconds: 600,
  registration_ttl_seconds: 86400,
  attempt_limit: 3,
  resend_cooldown_seconds: 60,
  window_seconds: 3600,
  register_address: 20,
  register_mailbox: 3,
  register_global: 500,
  confirm_address: 60,
  confirm_mailbox: 15,
  confirm_global: 2000,
};
function fixture() {
  const query = jest.fn();
  const store = new SignupStore(
    { transaction: (run) => run({ query }) },
    policy.version,
  );
  return {
    query,
    store,
    statements: (): Prisma.Sql[] => query.mock.calls.map((call) => call[0]),
  };
}
const statementsText = (statements: Prisma.Sql[]) =>
  statements.map((statement) => statement.text).join('\n');

describe('durable registration store SQL and transaction boundaries', () => {
  it.each(['register', 'confirm'] as const)(
    'charges %s address/mailbox/global atomically and retains refusals',
    async (action) => {
      const f = fixture();
      const crypto = new SignupCrypto(Buffer.alloc(32, 7));
      const subjects = {
        address: crypto.budget('address', address),
        mailbox: crypto.budget('mailbox', email),
      };
      const global = crypto.budget('global', 'self-signup');
      f.query
        .mockResolvedValueOnce([policy])
        .mockResolvedValueOnce([{ now: new Date() }])
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([{ count: policy[`${action}_mailbox`] + 1 }])
        .mockResolvedValueOnce([{ count: 1 }]);
      await expect(f.store.charge(action, subjects, global)).resolves.toBe(
        false,
      );
      expect(f.query).toHaveBeenCalledTimes(5);
      const sql = statementsText(f.statements());
      expect(sql).toContain(
        'ON CONFLICT (action, dimension, subject_digest, window_start)',
      );
      expect(sql).toContain('LEAST(self_signup_budgets.count, 2147483646) + 1');
      expect(sql).not.toContain(email);
      expect(sql).not.toContain(address);
      expect(f.statements()[2].values).toContain(subjects.address);
      expect(f.statements()[3].values).toContain(subjects.mailbox);
      expect(f.statements()[4].values).toContain(global);
    },
  );

  it('admits only charges within the data-defined limits and refuses absent policy', async () => {
    const f = fixture();
    f.query
      .mockResolvedValueOnce([policy])
      .mockResolvedValueOnce([{ now: new Date() }])
      .mockResolvedValueOnce([{ count: 1 }])
      .mockResolvedValueOnce([{ count: 1 }])
      .mockResolvedValueOnce([{ count: 1 }]);
    await expect(
      f.store.charge(
        'register',
        { address: 'address', mailbox: 'mailbox' },
        'global',
      ),
    ).resolves.toBe(true);
    f.query.mockResolvedValueOnce([]);
    await expect(
      f.store.reserve(registrationId, subjectId, email, 'digest'),
    ).rejects.toThrow('SELF_SIGNUP_POLICY_UNAVAILABLE');
  });

  it.each([true, false])(
    'reserves a durable UUID before remote creation; duplicate email is opaque (%s)',
    async (created) => {
      const f = fixture();
      f.query
        .mockResolvedValueOnce([policy])
        .mockResolvedValueOnce(created ? [registration()] : []);
      const result = await f.store.reserve(
        registrationId,
        subjectId,
        email,
        'digest',
      );
      expect(result?.id ?? null).toBe(created ? registrationId : null);
      const statement = f.statements()[1];
      expect(statement.text).toContain('ON CONFLICT (email) DO NOTHING');
      expect(statement.text).toContain('clock_timestamp()');
      expect(statement.values).toEqual([
        registrationId,
        subjectId,
        email,
        policy.version,
        'digest',
        86400,
      ]);
    },
  );

  it.each([true, false])(
    'reads only the exact registration/email/challenge (%s)',
    async (found) => {
      const f = fixture();
      f.query.mockResolvedValue(found ? [registration()] : []);
      expect((await f.store.read(registrationId))?.id ?? null).toBe(
        found ? registrationId : null,
      );
      expect((await f.store.readEmail(email))?.id ?? null).toBe(
        found ? registrationId : null,
      );
      expect((await f.store.readChallenge(challengeId))?.id ?? null).toBe(
        found ? registrationId : null,
      );
      expect((await f.store.delivery(challengeId))?.id ?? null).toBe(
        found ? registrationId : null,
      );
      expect(f.statements()[1].text).toContain(
        'expires_at > clock_timestamp()',
      );
      expect(f.statements()[3].text).toContain("state = 'pending'");
      expect(f.statements()[3].text).toContain(
        'code_expires_at > clock_timestamp()',
      );
    },
  );

  it.each([
    null,
    registration({ state: 'confirming' }),
    registration({ state: 'confirmed' }),
  ])(
    'does not issue after proof consumption or for missing rows',
    async (row) => {
      const f = fixture();
      f.query.mockResolvedValueOnce(row ? [row] : []);
      await expect(
        f.store.issue(registrationId, challengeId, 'digest'),
      ).resolves.toBeNull();
      expect(f.query).toHaveBeenCalledTimes(1);
    },
  );

  it.each([true, false])(
    'issues under the row lock with cooldown/expiry and replaces old challenge (%s)',
    async (issued) => {
      const f = fixture();
      f.query
        .mockResolvedValueOnce([registration()])
        .mockResolvedValueOnce([policy])
        .mockResolvedValueOnce(issued ? [registration()] : []);
      expect(
        (await f.store.issue(registrationId, challengeId, 'digest'))?.id ??
          null,
      ).toBe(issued ? registrationId : null);
      expect(f.statements()[0].text).toContain('FOR UPDATE');
      const update = f.statements()[2].text;
      expect(update).toContain('attempts = 0');
      expect(update).toContain('LEAST(expires_at');
      expect(update).toContain(
        'issued_at IS NULL OR issued_at <= clock_timestamp()',
      );
      expect(update).toContain('expires_at > clock_timestamp()');
    },
  );

  it.each([
    null,
    registration({ state: 'confirming' }),
    registration({ state: 'confirmed' }),
  ])(
    'single-use claim refuses a missing/consumed/replayed challenge',
    async (row) => {
      const f = fixture();
      f.query
        .mockResolvedValueOnce(row ? [row] : [])
        .mockResolvedValueOnce([policy])
        .mockResolvedValueOnce([registration({ state: 'confirming' })]);
      await expect(f.store.claim(challengeId, 'digest')).resolves.toBeNull();
      expect(f.query).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['confirming', 'pending', null])(
    'claim enforces attempts, both expiries and challenge-bound digest (%s)',
    async (state) => {
      const f = fixture();
      f.query
        .mockResolvedValueOnce([registration()])
        .mockResolvedValueOnce([policy])
        .mockResolvedValueOnce(state ? [registration({ state })] : []);
      expect((await f.store.claim(challengeId, 'digest'))?.state ?? null).toBe(
        state === 'confirming' ? 'confirming' : null,
      );
      const text = statementsText(f.statements());
      expect(text).toContain('FOR UPDATE');
      expect(text).toContain('attempts = attempts + 1');
      expect(text).toContain("THEN 'confirming' ELSE 'pending'");
      expect(text).toContain("AND state = 'pending'");
      expect(text).toContain(
        'expires_at > clock_timestamp() AND code_expires_at > clock_timestamp()',
      );
      expect(text).toContain('AND attempts <');
      expect(f.statements()[2].values).toEqual(['digest', registrationId, 3]);
    },
  );

  it.each([true, false])(
    'completion is bound to both reserved ids and consumed state (%s)',
    async (won) => {
      const f = fixture();
      f.query.mockResolvedValueOnce(won ? [{ id: registrationId }] : []);
      await expect(f.store.complete(registrationId, subjectId)).resolves.toBe(
        won,
      );
      expect(f.statements()[0].text).toContain("AND state = 'confirming'");
      expect(f.statements()[0].values).toEqual([registrationId, subjectId]);
    },
  );

  it('the Prisma adapter executes the exact tagged statement inside the existing transaction', async () => {
    const query = jest.fn().mockResolvedValue([{ id: otherId }]);
    const transaction = jest.fn((run) => run({ $queryRaw: query }));
    const prisma = Object.assign(Object.create(PrismaService.prototype), {
      $transaction: transaction,
    });
    const adapter = new SignupPrismaDatabase(prisma);
    const statement = Prisma.sql`SELECT ${otherId} AS id`;
    await expect(
      adapter.transaction((sql) => sql.query(statement)),
    ).resolves.toEqual([{ id: otherId }]);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(statement);
  });
});
