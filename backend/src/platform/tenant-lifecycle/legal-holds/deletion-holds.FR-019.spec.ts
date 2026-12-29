/**
 * Feature 36 FR-019 / FR-020 (BP-TENANT-DELETE-001): the deletion plan reads
 * the privacy_legal_holds register. A register row names a person and has no
 * data class or store, so any hold in force in the tenant holds everything.
 */
import { Logger } from '@nestjs/common';
import { ErrorCode } from '../../../common/errors/error-codes';
import { PrivacyRegisterLegalHolds } from './privacy-register-legal-holds';
import {
  ACTOR,
  HOLD,
  holdRow,
  LATER_HOLD,
  makeDb,
  makeService,
  NOW,
  OTHER_TENANT,
  RecordingExecutor,
  SECRET,
  TENANT,
} from './deletion-holds-db.spec-helper';

const dto = (intent_id: string) => ({ reason: 'exit', intent_id });
const reading = (db: ReturnType<typeof makeDb>) =>
  new PrivacyRegisterLegalHolds(db.prisma).activeHolds(TENANT);

beforeEach(() => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('AC1 a hold in force holds every planned item', () => {
  it('BP-TENANT-DELETE-001 FR-019 AC1: every item is retain_legal_hold citing the hold row id', async () => {
    const db = makeDb();
    db.register.rows.push(holdRow());
    const plan = await makeService(db).createDryRun(TENANT, ACTOR, dto('p-1'));
    expect(plan.holds_status).toBe('known');
    // Purge classes, immutable history and uncovered stores alike.
    expect(plan.items.length).toBeGreaterThan(3);
    for (const item of plan.items) {
      expect(item).toMatchObject({
        planned_action: 'retain_legal_hold',
        outcome: 'held',
        hold_ref: HOLD,
      });
    }
  });

  it('BP-TENANT-DELETE-001 FR-019 AC1: several holds give one tenant-wide reading citing the oldest', async () => {
    const db = makeDb();
    db.register.rows.push(
      holdRow({ id: LATER_HOLD, created_at: new Date('2026-12-05T00:00:00Z') }),
      holdRow({ expires_at: new Date('2027-06-01T00:00:00Z') }),
    );
    await expect(reading(db)).resolves.toEqual({
      status: 'known',
      holds: [{ hold_ref: HOLD, data_class: '*', store: '*' }],
    });
  });
});

describe('AC2 only a hold in force, of this tenant, holds anything', () => {
  it.each([
    ['released', { released_at: new Date('2026-12-10T00:00:00Z') }],
    ['expired', { expires_at: new Date('2026-12-10T00:00:00Z') }],
    ['expiring exactly now', { expires_at: NOW }],
    ['of another tenant', { tenant_id: OTHER_TENANT }],
  ])(
    'BP-TENANT-DELETE-001 FR-019 AC2: a hold %s holds nothing',
    async (_name, over) => {
      const db = makeDb();
      db.register.rows.push(holdRow(over));
      await expect(reading(db)).resolves.toEqual({
        status: 'known',
        holds: [],
      });
      const plan = await makeService(db).createDryRun(
        TENANT,
        ACTOR,
        dto('p-2'),
      );
      expect(plan.items.some((i) => i.planned_action === 'purge')).toBe(true);
      expect(plan.items.every((i) => i.hold_ref === null)).toBe(true);
    },
  );

  it('BP-TENANT-DELETE-001 FR-019 AC2: a hold expiring later is still in force', async () => {
    const db = makeDb();
    db.register.rows.push(holdRow({ expires_at: new Date(NOW.getTime() + 1) }));
    await expect(reading(db)).resolves.toEqual({
      status: 'known',
      holds: [{ hold_ref: HOLD, data_class: '*', store: '*' }],
    });
  });
});

describe('AC3 a failed register read holds everything', () => {
  it('BP-TENANT-DELETE-001 FR-019 AC3: the plan records holds unknown and plans no purge', async () => {
    const db = makeDb();
    db.register.findFirst.mockRejectedValue(new Error('connection reset'));
    const plan = await makeService(db).createDryRun(TENANT, ACTOR, dto('p-3'));
    expect(db.register.findFirst).toHaveBeenCalled();
    expect(plan.holds_status).toBe('unknown');
    for (const item of plan.items) {
      expect(item).toMatchObject({
        planned_action: 'retain_legal_hold',
        outcome: 'held',
        hold_ref: 'HOLDS_UNKNOWN',
      });
    }
  });

  it('BP-TENANT-DELETE-001 FR-019 AC3: a read that fails at execution stops every store effect', async () => {
    const db = makeDb();
    const executor = new RecordingExecutor();
    const service = makeService(db, { admitted: true, executor });
    const plan = await service.createDryRun(TENANT, ACTOR, dto('p-4'));
    db.register.findFirst.mockRejectedValue(new Error('connection reset'));
    const after = await service.execute(TENANT, plan.id, ACTOR, {
      intent_id: 'x-4',
    });
    expect(executor.calls).toEqual([]);
    const planned = after.items.filter((i) => i.planned_action === 'purge');
    expect(planned.length).toBeGreaterThan(0);
    expect(planned.every((i) => i.hold_ref === 'HOLDS_UNKNOWN')).toBe(true);
  });
});

describe('AC4 a hold placed after planning stops execution', () => {
  it('BP-TENANT-DELETE-001 FR-019 AC4: execution re-reads the register and purges nothing', async () => {
    const db = makeDb();
    const executor = new RecordingExecutor();
    const service = makeService(db, { admitted: true, executor });
    const plan = await service.createDryRun(TENANT, ACTOR, dto('p-5'));
    const planned = plan.items.filter((i) => i.planned_action === 'purge');
    expect(planned.length).toBeGreaterThan(0);

    db.register.rows.push(holdRow());
    const after = await service.execute(TENANT, plan.id, ACTOR, {
      intent_id: 'x-5',
    });

    expect(executor.calls).toEqual([]);
    expect(after.state).toBe('partial');
    expect(db.tombstones.rows).toEqual([]);
    for (const item of after.items.filter((i) => i.planned_action === 'purge'))
      expect(item).toMatchObject({ outcome: 'held', hold_ref: HOLD });
  });

  it('BP-TENANT-DELETE-001 FR-019 AC4: a hold placed between passes stops the retry of a failed store', async () => {
    const db = makeDb();
    const executor = new RecordingExecutor();
    executor.results = ['failed', 'failed'];
    const service = makeService(db, { admitted: true, executor });
    const plan = await service.createDryRun(TENANT, ACTOR, dto('p-6'));
    await service.execute(TENANT, plan.id, ACTOR, { intent_id: 'x-6a' });
    const attempted = executor.calls.length;
    expect(attempted).toBe(2);

    db.register.rows.push(holdRow());
    const after = await service.execute(TENANT, plan.id, ACTOR, {
      intent_id: 'x-6b',
    });

    expect(executor.calls).toHaveLength(attempted);
    expect(
      after.items.filter((i) => i.outcome === 'held' && i.hold_ref === HOLD),
    ).toHaveLength(2);
  });
});

describe('AC5 no counsel row purges nothing and no register content leaves', () => {
  it('BP-TENANT-DELETE-001 FR-019 FR-020 AC5: with a clear register and no counsel row nothing is purged and execution is not admitted', async () => {
    const db = makeDb();
    const executor = new RecordingExecutor();
    const service = makeService(db, { policy: null, executor });
    const plan = await service.createDryRun(TENANT, ACTOR, dto('p-7'));
    expect(plan.holds_status).toBe('known');
    expect(plan.purge_permitted).toBe(false);
    expect(plan.items.filter((i) => i.planned_action === 'purge')).toEqual([]);
    await expect(
      service.execute(TENANT, plan.id, ACTOR, { intent_id: 'x-7' }),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(executor.calls).toEqual([]);
  });

  it('BP-TENANT-DELETE-001 FR-019 AC5: ground, authority and subject are not read, planned, audited or logged', async () => {
    const db = makeDb();
    db.register.rows.push(holdRow());
    const logged = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const other = (['log', 'error', 'debug', 'verbose'] as const).map((level) =>
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined),
    );
    const console_ = (['log', 'warn', 'error'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => undefined),
    );
    const service = makeService(db);
    const plan = await service.createDryRun(TENANT, ACTOR, dto('p-8'));
    const read = await service.read(TENANT, plan.id);
    expect(db.register.findFirst.mock.calls[0]?.[0].select).toEqual({
      id: true,
    });
    expect(plan.items[0]?.hold_ref).toBe(HOLD);

    db.register.findFirst.mockRejectedValue(
      new Error(`${SECRET.ground} ${SECRET.authority} ${SECRET.subject_ref}`),
    );
    const unknown = await service.createDryRun(TENANT, ACTOR, dto('p-9'));

    expect(logged.mock.calls).toEqual([
      ['Legal-hold register read failed; every item is held'],
    ]);
    for (const spy of [...other, ...console_])
      expect(spy).not.toHaveBeenCalled();
    const everything = JSON.stringify([plan, read, unknown, db.audits.rows]);
    for (const secret of Object.values(SECRET))
      expect(everything).not.toContain(secret);
  });
});
