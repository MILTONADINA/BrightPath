import { Logger } from '@nestjs/common';
import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import {
  END,
  FAMILY,
  NOW,
  PERSON,
  SCHOOL,
  TENANT,
  actor,
  input,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-026: the evaluation time is the database clock, after the lock. */
type World = ReturnType<typeof world>;
const checker = (w: World) =>
  new NamedApproverService(w.prisma, { user: { tenant_id: TENANT } });
const AFTER_END = new Date('2026-12-23T10:00:01.000Z');

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
});
afterEach(() => {
  jest.useRealTimers();
});

describe('a committed revocation is a revocation (FR-026)', () => {
  it('refuses a grant whose committed revocation carries a later revoked_at than the evaluation time', async () => {
    const w = world();
    const grant = w.nominated();
    w.db.access_grant_revocations.rows.push({
      grant_id: grant.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      revoked_at: END,
    });
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
  });
});

describe('the database clock decides, after the school lock (FR-026)', () => {
  it('ignores the process clock and answers as of the database clock', async () => {
    const w = world();
    w.nominated();
    w.clock.now = AFTER_END;
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
  });

  it('locks, then reads the clock, then reads the grants, all on the supplied transaction', async () => {
    const w = world();
    w.nominated();
    const outside = world();
    expect(
      await checker(outside).isNamedApprover(SCHOOL, FAMILY, PERSON, w.tx),
    ).toBe(true);
    const lock = w.db.$executeRaw.mock.invocationCallOrder[0];
    const time = w.db.$queryRaw.mock.invocationCallOrder[0];
    expect(lock).toBeLessThan(time);
    for (const read of [
      w.db.organizations.findFirst,
      w.db.profiles.findFirst,
      w.db.access_grants.findMany,
      w.db.access_grant_revocations.findMany,
      w.db.user_roles.findFirst,
    ])
      expect(read.mock.invocationCallOrder[0]).toBeGreaterThan(time);
    expect(outside.db.access_grants.findMany).not.toHaveBeenCalled();
    expect(outside.db.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a window that ends while the check waits for the lock', async () => {
    const w = world();
    w.nominated();
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.clock.now = AFTER_END;
      return Promise.resolve(1);
    });
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON, w.tx)).toBe(
      false,
    );
  });

  it('takes the writers lock key even when the caller spells the school id in upper case', async () => {
    const w = world();
    const school = 'abcdefab-0000-4000-8000-00000000000a';
    await checker(w).isNamedApprover(
      school.toUpperCase(),
      FAMILY,
      PERSON,
      w.tx,
    );
    expect(w.db.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        values: [`access-role-grants:${TENANT}:${school}`],
      }),
    );
  });

  it.each(['repeatable read', 'serializable'])(
    'refuses a %s transaction, whose snapshot predates the lock wait',
    async (isolation) => {
      const w = world();
      w.nominated();
      w.clock.isolation = isolation;
      await expect(
        checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON, w.tx),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_ISOLATION_UNSUPPORTED' },
      });
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    },
  );

  it('refuses when the database gives no usable clock, before any grant read', async () => {
    const w = world();
    w.nominated();
    w.db.$queryRaw.mockResolvedValueOnce([]);
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
    w.clock.now = new Date('invalid');
    expect(await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(
      false,
    );
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('reads the clock as an epoch, which no session time zone can shift', async () => {
    const w = world();
    await checker(w).isNamedApprover(SCHOOL, FAMILY, PERSON);
    const text = w.db.$queryRaw.mock.calls[0][0]?.text;
    expect(text).toContain('extract(epoch from clock_timestamp())');
    expect(text).not.toMatch(/clock_timestamp\(\) AS/);
  });
});

describe('a consumer cannot supply an evaluation time (FR-026)', () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it.each(['isNamedApprover', 'decision', 'requireNamedApprover'] as const)(
    '%s in a release runtime refuses a supplied time before any read and answers from the database clock',
    async (method) => {
      process.env.NODE_ENV = 'production';
      const w = world();
      w.nominated();
      w.clock.now = AFTER_END;
      const check = checker(w);
      await expect(
        Reflect.apply(check[method], check, [SCHOOL, FAMILY, PERSON, NOW]),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_TRANSACTION_INVALID' },
      });
      expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
      expect(await check.isNamedApprover(SCHOOL, FAMILY, PERSON)).toBe(false);
    },
  );

  it('refuses a root database client passed as the transaction, which could not hold the lock', async () => {
    const w = world();
    w.nominated();
    const root = Object.assign({}, w.db, { $connect: jest.fn() });
    const check = checker(w);
    await expect(
      Reflect.apply(check.isNamedApprover, check, [
        SCHOOL,
        FAMILY,
        PERSON,
        root,
      ]),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_TRANSACTION_INVALID' },
    });
  });
});

describe('naming and withdrawing take their time after the lock (FR-026)', () => {
  it('refuses a nomination when the administrator grant ends while waiting for the lock', async () => {
    const w = world();
    w.db.access_grants.rows[0].effective_to = END;
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.clock.now = AFTER_END;
      return Promise.resolve(1);
    });
    await expect(
      new ApproverGrantsService(w.prisma).issue(
        actor(),
        input({
          effectiveFrom: AFTER_END,
          effectiveTo: new Date('2026-12-24T10:00:00.000Z'),
        }),
      ),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_ISSUER_REQUIRED' } });
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('names nobody when the database gives no usable clock', async () => {
    const w = world();
    w.db.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      new ApproverGrantsService(w.prisma).issue(actor(), input()),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_CLOCK_UNAVAILABLE' },
    });
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });

  it('records a withdrawal at the database time read after the lock', async () => {
    const w = world();
    const grant = w.nominated();
    const later = new Date('2026-12-22T11:00:00.000Z');
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.clock.now = later;
      return Promise.resolve(1);
    });
    await new ApproverGrantsService(w.prisma).revoke(actor(), {
      organizationId: SCHOOL,
      family: FAMILY,
      grantId: String(grant.id),
      intentId: 'intent-revoke-1',
      reason: 'Ended',
    });
    expect(w.db.access_grant_revocations.rows[0].revoked_at).toEqual(later);
    expect(w.db.access_grant_events.rows[0].effective_at).toEqual(later);
  });
});
