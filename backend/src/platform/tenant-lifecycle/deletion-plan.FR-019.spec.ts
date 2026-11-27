/**
 * Feature 36 FR-019 (BP-TENANT-DELETE-001): deletion is an identity-verified,
 * resumable, data-class and jurisdiction-specific plan. Legal holds and
 * immutable history win; every store is inventoried; partial failure resumes
 * idempotently; irreversible omissions are disclosed; hold, provider or backup
 * failure keeps explicit partial outcomes until reconciled.
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { DeletionPlanService } from './deletion-plan.service';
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
} from './deletion-plan.ports';
import { DELETION_STORES } from './dto/deletion-plan.dto';
import { makeTable, serialPrisma } from './testing/claims-db.fixture';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '33333333-3333-4333-8333-333333333333';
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

type Opts = {
  policy?: DeletionRetentionPolicy | null;
  holds?: LegalHoldReading;
  admitted?: boolean;
  executor?: ScriptedExecutor;
};

function service(db: ReturnType<typeof makeDb>, opts: Opts = {}) {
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

describe('FR-019 deletion is a resumable, jurisdiction- and data-class-specific plan', () => {
  it('BP-TENANT-DELETE-001 FR-019: inventories every store for the tenant jurisdiction and cannot purge without a counsel policy row', async () => {
    const db = makeDb();
    const plan = await service(db).createDryRun(TENANT, ACTOR, {
      reason: 'exit',
      intent_id: 'p-1',
    });
    expect(plan.state).toBe('dry_run');
    expect(plan.jurisdiction).toBe('KE');
    expect(new Set(plan.items.map((i) => i.store))).toEqual(
      new Set(DELETION_STORES),
    );
    expect(plan.purge_permitted).toBe(false);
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

  it('BP-TENANT-DELETE-001 FR-019: legal holds and immutable history win over the policy action; omissions are disclosed', async () => {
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

  it('BP-TENANT-DELETE-001 FR-019: an unknown hold register holds every item', async () => {
    const db = makeDb();
    const plan = await service(db, { policy: POLICY }).createDryRun(
      TENANT,
      ACTOR,
      { reason: 'exit', intent_id: 'p-3' },
    );
    expect(plan.holds_status).toBe('unknown');
    expect(plan.items.every((i) => i.outcome === 'held')).toBe(true);
  });

  it('BP-TENANT-DELETE-001 FR-019: a provider or backup failure keeps an explicit partial outcome; replay is idempotent and resume retries only the failure', async () => {
    const db = makeDb();
    const executor = new ScriptedExecutor();
    executor.failOnce.add('provider');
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
    expect(db.tombstones.rows).toHaveLength(0);
    const afterFirst = executor.calls.length;
    const replay = await svc.execute(
      TENANT,
      plan.id,
      ACTOR,
      { intent_id: 'x-4a' },
      T0,
    );
    expect(replay.state).toBe('partial');
    expect(executor.calls.length).toBe(afterFirst);
    const resumed = await svc.execute(
      TENANT,
      plan.id,
      ACTOR,
      { intent_id: 'x-4b' },
      T0,
    );
    expect(
      new Set(executor.calls.slice(afterFirst).map((c) => c.store)),
    ).toEqual(new Set(['provider', 'backup']));
    expect(resumed.state).toBe('completed');
    expect(db.tombstones.rows[0].disclosed_omissions).toEqual([
      expect.objectContaining({
        store: 'backup',
        omission: expect.stringContaining('age out'),
      }),
    ]);
  });

  it('BP-TENANT-DELETE-001 FR-019: never deletes the tenant, plan or audit rows, and a plan of another tenant is not found', async () => {
    const db = makeDb();
    const svc = service(db, {
      policy: POLICY,
      holds: known(),
      admitted: true,
      executor: new ScriptedExecutor(),
    });
    const plan = await svc.createDryRun(TENANT, ACTOR, {
      reason: 'exit',
      intent_id: 'p-5',
    });
    await svc.execute(TENANT, plan.id, ACTOR, { intent_id: 'x-5' }, T0);
    expect(db.deletes).not.toHaveBeenCalled();
    const denied = await rejection(svc.read(OTHER_TENANT, plan.id));
    expect(denied.code).toBe(ErrorCode.TENANT_DELETION_PLAN_NOT_FOUND);
  });
});
