/**
 * Feature 36 FR-019 / FR-020 (BP-TENANT-DELETE-001; BP-TENANT-DELETE-AC-001,
 * BP-BLUEPRINT-0092-R04-AC-001, BP-BLUEPRINT-0093-R02-AC-001).
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { DeletionPlanService } from './tenant-lifecycle/deletion-plan.service';
import {
  DeletionExecutionNotAdmitted,
  NoCounselRetentionPolicy,
  UnconfiguredDeletionStoreExecutor,
  UnknownLegalHolds,
  type DeletionRetentionPolicy,
  type DeletionStoreEffect,
  type DeletionStoreResult,
  type LegalHold,
  type LegalHoldReading,
} from './tenant-lifecycle/deletion-plan.ports';
import { DELETION_STORES } from './tenant-lifecycle/dto/deletion-plan.dto';
import {
  makeTable,
  serialPrisma,
} from './tenant-lifecycle/testing/claims-db.fixture';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const T0 = new Date('2026-11-12T08:00:00Z');

const POLICY: DeletionRetentionPolicy = {
  policy_ref: 'counsel-matrix-test',
  version: 'v1',
  jurisdiction: 'KE',
  classes: [
    ...DELETION_STORES.filter((s) => s !== 'database').map((store) => ({
      data_class: 'operational',
      store,
      action: 'purge' as const,
      immutable_history: false,
      irreversible_omission:
        store === 'backup' ? 'Backups age out; not purged selectively' : null,
    })),
    {
      data_class: 'operational',
      store: 'database',
      action: 'purge',
      immutable_history: false,
      irreversible_omission: null,
    },
    {
      data_class: 'financial',
      store: 'database',
      action: 'purge',
      immutable_history: true,
      irreversible_omission: null,
    },
    {
      data_class: 'messages',
      store: 'database',
      action: 'purge',
      immutable_history: false,
      irreversible_omission: null,
    },
  ],
};

async function rejection(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a DomainException');
}

function makeDb() {
  const plans = makeTable([
    {
      name: 'tenant_deletion_plans_tenant_intent_key',
      key: (r) => `${r.tenant_id}|${r.intent_id}`,
    },
  ]);
  const items = makeTable(
    [
      {
        name: 'tenant_deletion_plan_items_inventory_key',
        key: (r) => `${r.plan_id}|${r.store}|${r.data_class}`,
      },
    ],
    { last_attempt_at: null },
  );
  const runs = makeTable([
    {
      name: 'tenant_deletion_plan_runs_tenant_intent_key',
      key: (r) => `${r.tenant_id}|${r.intent_id}`,
    },
  ]);
  const tombstones = makeTable([
    { name: 'tenant_deletion_tombstones_plan_key', key: (r) => r.plan_id },
  ]);
  const audits = makeTable();
  const deletes = jest.fn();
  const withItems = async (plan: Record<string, any> | null) =>
    plan
      ? {
          ...plan,
          items: items.rows
            .filter((i) => i.plan_id === plan.id)
            .map((i) => ({ ...i })),
        }
      : null;
  const models = {
    tenants: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === TENANT ? { id: TENANT, country_code: 'ke' } : null,
      ),
      delete: deletes,
      update: deletes,
    },
    tenant_deletion_plans: {
      ...plans,
      findFirst: jest.fn(async (args: any) =>
        withItems(await plans.findFirst(args)),
      ),
    },
    tenant_deletion_plan_items: items,
    tenant_deletion_plan_runs: runs,
    tenant_deletion_tombstones: tombstones,
    audit_logs: { ...audits, deleteMany: deletes, delete: deletes },
    $executeRaw: jest.fn(async () => 1),
  };
  return {
    prisma: serialPrisma(models),
    plans,
    items,
    runs,
    tombstones,
    audits,
    deletes,
  };
}

class ScriptedExecutor {
  calls: DeletionStoreEffect[] = [];
  failOnce = new Set<string>();
  async apply(effect: DeletionStoreEffect): Promise<DeletionStoreResult> {
    this.calls.push(effect);
    if (this.failOnce.has(effect.store)) {
      this.failOnce.delete(effect.store);
      return 'failed';
    }
    return 'purged';
  }
}

function service(
  db: ReturnType<typeof makeDb>,
  opts: {
    policy?: DeletionRetentionPolicy | null;
    holds?: LegalHoldReading;
    admitted?: boolean;
    executor?: ScriptedExecutor;
  } = {},
) {
  return new DeletionPlanService(
    db.prisma,
    opts.policy === undefined
      ? new NoCounselRetentionPolicy()
      : { read: async () => opts.policy ?? null },
    opts.holds
      ? { activeHolds: async () => opts.holds! }
      : new UnknownLegalHolds(),
    opts.admitted
      ? { isAdmitted: () => true }
      : new DeletionExecutionNotAdmitted(),
    opts.executor ?? new UnconfiguredDeletionStoreExecutor(),
  );
}

const known = (holds: LegalHold[] = []): LegalHoldReading => ({
  status: 'known',
  holds,
});

describe('BPA-TENANCY-LIFECYCLE D3 BP-TENANT-DELETE-AC-001: legal holds win; all stores inventoried; partial failure resumes idempotently', () => {
  it('inventories every store and refuses to purge without a counsel policy row (LB-08-RETENTION)', async () => {
    const db = makeDb();
    const plan = await service(db).createDryRun(TENANT, ACTOR, {
      reason: 'exit',
      intent_id: 'p-1',
    });
    expect(plan.state).toBe('dry_run');
    expect(plan.purge_permitted).toBe(false);
    expect(plan.jurisdiction).toBe('KE');
    expect(new Set(plan.items.map((i) => i.store))).toEqual(
      new Set(DELETION_STORES),
    );
    expect(plan.items.every((i) => i.planned_action !== 'purge')).toBe(true);
    const denied = await rejection(
      service(db, { admitted: true }).execute(
        TENANT,
        plan.id,
        ACTOR,
        { intent_id: 'x-1' },
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.TENANT_DELETION_POLICY_REQUIRED);
  });

  it('lets legal holds and immutable history win over the policy action', async () => {
    const db = makeDb();
    const holds = known([
      { hold_ref: 'hold-7', data_class: 'messages', store: 'database' },
    ]);
    const plan = await service(db, { policy: POLICY, holds }).createDryRun(
      TENANT,
      ACTOR,
      { reason: 'exit', intent_id: 'p-2' },
    );
    const byClass = (cls: string) =>
      plan.items.find((i) => i.store === 'database' && i.data_class === cls)!;
    expect(byClass('messages')).toMatchObject({
      planned_action: 'retain_legal_hold',
      hold_ref: 'hold-7',
      outcome: 'held',
    });
    expect(byClass('financial')).toMatchObject({
      planned_action: 'retain_immutable_history',
      outcome: 'retained',
    });
    expect(
      plan.items.find((i) => i.store === 'backup')!.irreversible_omission,
    ).toContain('age out');
  });

  it('holds every item when the hold register is unknown', async () => {
    const db = makeDb();
    const plan = await service(db, { policy: POLICY }).createDryRun(
      TENANT,
      ACTOR,
      { reason: 'exit', intent_id: 'p-3' },
    );
    expect(plan.holds_status).toBe('unknown');
    expect(plan.items.every((i) => i.outcome === 'held')).toBe(true);
  });

  it('keeps explicit partial outcomes and resumes idempotently, then tombstones with disclosed omissions', async () => {
    const db = makeDb();
    const executor = new ScriptedExecutor();
    executor.failOnce.add('backup');
    const svc = service(db, {
      policy: POLICY,
      holds: known(),
      admitted: true,
      executor,
    });
    const plan = await svc.createDryRun(TENANT, ACTOR, {
      reason: 'exit',
      intent_id: 'p-4',
    });
    const first = await svc.execute(
      TENANT,
      plan.id,
      ACTOR,
      { intent_id: 'x-4a' },
      T0,
    );
    expect(first.state).toBe('partial');
    expect(first.items.find((i) => i.store === 'backup')!.outcome).toBe(
      'failed',
    );
    const callsAfterFirst = executor.calls.length;
    const replay = await svc.execute(
      TENANT,
      plan.id,
      ACTOR,
      { intent_id: 'x-4a' },
      T0,
    );
    expect(replay.state).toBe('partial');
    expect(executor.calls.length).toBe(callsAfterFirst);
    const resumed = await svc.execute(
      TENANT,
      plan.id,
      ACTOR,
      { intent_id: 'x-4b' },
      T0,
    );
    expect(executor.calls.slice(callsAfterFirst).map((c) => c.store)).toEqual([
      'backup',
    ]);
    expect(resumed.state).toBe('completed');
    expect(db.tombstones.rows).toHaveLength(1);
    expect(db.tombstones.rows[0].disclosed_omissions).toEqual([
      expect.objectContaining({
        store: 'backup',
        omission: expect.stringContaining('age out'),
      }),
    ]);
  });
});

describe('BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0092-R04-AC-001: each allowed and forbidden delete edge; a flag cannot erase recovery or audit', () => {
  it('refuses execution in FIRST_SCHOOL_PORTAL_V1 (FR-020 retain-and-restrict) before any read', async () => {
    const db = makeDb();
    const plan = await service(db, {
      policy: POLICY,
      holds: known(),
    }).createDryRun(TENANT, ACTOR, { reason: 'exit', intent_id: 'p-5' });
    const denied = await rejection(
      service(db, { policy: POLICY }).execute(
        TENANT,
        plan.id,
        ACTOR,
        { intent_id: 'x-5' },
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(db.runs.rows).toHaveLength(0);
  });

  it('refuses a plan whose policy version changed since the dry run', async () => {
    const db = makeDb();
    const plan = await service(db, {
      policy: POLICY,
      holds: known(),
    }).createDryRun(TENANT, ACTOR, { reason: 'exit', intent_id: 'p-6' });
    const changed = { ...POLICY, version: 'v2' };
    const denied = await rejection(
      service(db, { policy: changed, holds: known(), admitted: true }).execute(
        TENANT,
        plan.id,
        ACTOR,
        { intent_id: 'x-6' },
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.TENANT_DELETION_POLICY_REQUIRED);
  });

  it('ignores any client flag and never deletes audit, plan or tenant rows', async () => {
    const db = makeDb();
    const svc = service(db, {
      policy: POLICY,
      holds: known(),
      admitted: true,
      executor: new ScriptedExecutor(),
    });
    const flagged = {
      reason: 'exit',
      intent_id: 'p-7',
      force: true,
      skip_holds: true,
    } as never;
    const plan = await svc.createDryRun(TENANT, ACTOR, flagged);
    const same = await svc.createDryRun(TENANT, ACTOR, {
      reason: 'exit',
      intent_id: 'p-7',
    });
    expect(same.id).toBe(plan.id);
    await svc.execute(TENANT, plan.id, ACTOR, { intent_id: 'x-7' }, T0);
    expect(db.deletes).not.toHaveBeenCalled();
    expect(db.audits.rows.map((a) => a.action)).toEqual([
      'TENANT_DELETION_PLAN_DRY_RUN',
      'TENANT_DELETION_PLAN_EXECUTE_PASS',
    ]);
  });

  it('answers a plan of another tenant as not found', async () => {
    const db = makeDb();
    const plan = await service(db).createDryRun(TENANT, ACTOR, {
      reason: 'exit',
      intent_id: 'p-8',
    });
    const denied = await rejection(
      service(db).read('33333333-3333-4333-8333-333333333333', plan.id),
    );
    expect(denied.code).toBe(ErrorCode.TENANT_DELETION_PLAN_NOT_FOUND);
  });
});

describe('BPA-TENANCY-LIFECYCLE D3 BP-BLUEPRINT-0093-R02-AC-001: delete: no cascade from cancel; hold, provider or backup failure keeps partial outcomes', () => {
  it('a hold raised after the dry run, a provider failure and a backup failure keep the plan partial', async () => {
    const db = makeDb();
    const executor = new ScriptedExecutor();
    executor.failOnce.add('provider');
    executor.failOnce.add('backup');
    const plan = await service(db, {
      policy: POLICY,
      holds: known(),
    }).createDryRun(TENANT, ACTOR, { reason: 'exit', intent_id: 'p-9' });
    const lateHold = known([
      { hold_ref: 'hold-late', data_class: '*', store: 'storage' },
    ]);
    const result = await service(db, {
      policy: POLICY,
      holds: lateHold,
      admitted: true,
      executor,
    }).execute(TENANT, plan.id, ACTOR, { intent_id: 'x-9' }, T0);
    expect(result.state).toBe('partial');
    const outcome = (store: string) =>
      result.items.find((i) => i.store === store)!.outcome;
    expect(outcome('storage')).toBe('held');
    expect(outcome('provider')).toBe('failed');
    expect(outcome('backup')).toBe('failed');
    expect(executor.calls.map((c) => c.store)).not.toContain('storage');
    expect(db.tombstones.rows).toHaveLength(0);
  });

  it('no plan exists until an operator creates one (cancellation never creates or runs a plan)', () => {
    const db = makeDb();
    service(db);
    expect(db.plans.rows).toHaveLength(0);
    expect(db.items.rows).toHaveLength(0);
  });
});
