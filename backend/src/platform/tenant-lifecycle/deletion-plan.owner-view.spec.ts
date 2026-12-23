/**
 * Feature 30 FR-060 / AS-R4-AC1: no legal-hold reference reaches the tenant
 * owner, over the real controller and deletion-plan service; the stored plan
 * item keeps it.
 */
import { DeletionPlanController } from './deletion-plan.controller';
import { DeletionPlanService } from './deletion-plan.service';
import {
  NoCounselRetentionPolicy,
  UnconfiguredDeletionStoreExecutor,
} from './deletion-plan.ports';
import {
  callerRequest,
  grantingAuthority,
} from '../../auth/role-grants/authority-source.di.spec-helper';
import { DELETION_STORES } from './dto/deletion-plan.dto';
import { makeTable, serialPrisma } from './testing/claims-db.fixture';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const HOLD = 'court-order-7';

function world() {
  const plans = makeTable([
    { name: 'plans', key: (r) => `${r.tenant_id}|${r.intent_id}` },
  ]);
  const items = makeTable(
    [{ name: 'items', key: (r) => `${r.plan_id}|${r.store}|${r.data_class}` }],
    { last_attempt_at: null },
  );
  const audits = makeTable();
  const withItems = (plan: Record<string, unknown> | null) =>
    plan
      ? { ...plan, items: items.rows.filter((i) => i.plan_id === plan.id) }
      : null;
  const prisma = serialPrisma({
    tenants: {
      findUnique: () => Promise.resolve({ id: TENANT, country_code: 'ke' }),
    },
    tenant_deletion_plans: {
      ...plans,
      findFirst: async (args: Parameters<typeof plans.findFirst>[0]) =>
        withItems(await plans.findFirst(args)),
    },
    tenant_deletion_plan_items: items,
    tenant_deletion_plan_runs: makeTable(),
    audit_logs: audits,
    $executeRaw: () => Promise.resolve(1),
  });
  const service = new DeletionPlanService(
    prisma,
    new NoCounselRetentionPolicy(),
    {
      activeHolds: () =>
        Promise.resolve({
          status: 'known',
          holds: [{ hold_ref: HOLD, data_class: '*', store: '*' }],
        }),
    },
    { isAdmitted: () => false },
    new UnconfiguredDeletionStoreExecutor(),
  );
  const controller = new DeletionPlanController(grantingAuthority(), service);
  const req = callerRequest({ sub: OWNER, tenant_id: TENANT });
  const create = () =>
    controller.create(TENANT, { reason: 'exit', intent_id: 'p-1' }, req);
  return { service, controller, items, req, create };
}

const noReference = (plan: { items: { hold_ref: string | null }[] }) => {
  expect(plan.items).toHaveLength(DELETION_STORES.length);
  expect(JSON.stringify(plan)).not.toContain(HOLD);
  expect(plan.items.every((i) => i.hold_ref === null)).toBe(true);
};

describe('AS-R4-AC1 deletion plan', () => {
  it('shows the owner that an item is held, never the reference', async () => {
    const w = world();
    const created = await w.create();
    noReference(created);
    expect(created.items[0]).toMatchObject({
      planned_action: 'retain_legal_hold',
      outcome: 'held',
    });
    // A replay of the same intent and a read answer the same view.
    noReference(await w.create());
    noReference(await w.controller.read(TENANT, created.id, w.req));
  });

  it('filters the answer of an execution pass too', async () => {
    const w = world();
    const full = await w.service.createDryRun(TENANT, OWNER, {
      reason: 'exit',
      intent_id: 'p-2',
    });
    const execute = jest.spyOn(w.service, 'execute').mockResolvedValue(full);
    noReference(
      await w.controller.execute(TENANT, full.id, { intent_id: 'x' }, w.req),
    );
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('keeps the reference in the stored plan and in the operator view', async () => {
    const w = world();
    const created = await w.create();
    expect(w.items.rows.map((i) => i.hold_ref)).toEqual(
      new Array(DELETION_STORES.length).fill(HOLD),
    );
    const record = await w.service.read(TENANT, created.id);
    expect(record.items.every((i) => i.hold_ref === HOLD)).toBe(true);
  });
});
