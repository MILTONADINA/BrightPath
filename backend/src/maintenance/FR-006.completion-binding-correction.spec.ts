import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { completeWorkOrderAtomic } from './maintenance-completion.helper';
import { correctCompletionAtomic } from './maintenance-completion-correction.helper';
import { MaintenanceCompletionCorrectionService } from './maintenance-completion-correction.service';
import {
  resolveMaintenanceAssetId,
  schoolLocalInstant,
} from './maintenance-asset-binding.helper';
import { completionDigest } from './maintenance-completion-digest.helper';
import { type MaintenanceActorContext } from './maintenance-scope.helper';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { MaintenanceCompletionCorrectionDto } from './dto/maintenance-completion-correction.dto';
import { readAssetMaintenance } from '../assets/asset-maintenance-read.helper';
import { AssetMaintenanceService } from '../assets/asset-maintenance.service';

/**
 * FR-006 (BP-BLUEPRINT-0752-001): a completion binds the exact asset, the school
 * leaf, the school-local and canonical instants and structured findings; a
 * correction appends a superseding row and never rewrites the original; the
 * asset-scoped maintenance read is tenant + leaf + asset predicated.
 * Written for the batch run; not executed by the builder.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const REQUEST = '20000000-0000-4000-8000-000000000001';
const ASSET = '30000000-0000-4000-8000-000000000001';
const PERFORMER = '40000000-0000-4000-8000-000000000001';
const INSPECTOR = '40000000-0000-4000-8000-000000000002';
const ORIGINAL = '60000000-0000-4000-8000-000000000001';

const ctx: MaintenanceActorContext = {
  tenantId: TENANT,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const leaf = { tenantId: TENANT, leafIds: [SCHOOL] };

function body(over: Partial<CompleteWorkOrderDto> = {}) {
  return Object.assign(new CompleteWorkOrderDto(), {
    intent_id: '50000000-0000-4000-8000-000000000001',
    workOrderVersion: 2,
    performerRef: PERFORMER,
    performedAt: '2026-11-10T08:30:00Z',
    findings: 'Replaced hinge',
    findingsDetail: {
      parts: [{ part: 'Hinge 90mm', quantity: '2', unit: 'each' }],
      meterReadings: [{ meter: 'run-hours', value: '1200', unit: 'h' }],
    },
    cost: { amount: '125.50', currency: 'ZAR' },
    financeRef: 'FIN-2026-0042',
    inspectionRef: 'INSP-2026-0107',
    inspectionAccepted: true,
    nextDueRule: 'annual',
    ...over,
  });
}

function correction(over: Partial<MaintenanceCompletionCorrectionDto> = {}) {
  return Object.assign(new MaintenanceCompletionCorrectionDto(), {
    ...body({ intent_id: '50000000-0000-4000-8000-000000000009' }),
    supersedesCompletionId: ORIGINAL,
    ...over,
  });
}

function world(request: Record<string, unknown> = {}) {
  const rows: Record<string, any>[] = [];
  const req = {
    id: REQUEST,
    status: 'in_progress',
    work_order_version: 2,
    organization_id: SCHOOL,
    asset_id: ASSET,
    ...request,
  };
  const db: any = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: PERFORMER }) },
    assets: { findFirst: jest.fn() },
    maintenance_requests: {
      findFirst: jest.fn().mockResolvedValue(req),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    maintenance_completions: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          rows.find((r) =>
            Object.entries(where).every(([k, v]) => r[k] === v),
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }: any) => {
        const row = { id: `c-${rows.length + 1}`, ...data };
        rows.push(row);
        return Promise.resolve(row);
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db, rows, prisma: db as PrismaService };
}

describe('FR-006 completion binds asset, school, local instant and findings', () => {
  it('binds the work order asset, school leaf, school-local instant and structured findings', async () => {
    const { prisma, db } = world();
    const row: any = await completeWorkOrderAtomic(
      prisma,
      ctx,
      REQUEST,
      INSPECTOR,
      body(),
    );
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      asset_id: ASSET,
      performed_local_time: '11:30:00',
      performed_timezone: 'Africa/Nairobi',
      cost_amount: '125.50',
      cost_currency: 'ZAR',
    });
    expect(row.performed_local_date.toISOString().slice(0, 10)).toBe(
      '2026-11-10',
    );
    expect(row.findings).toBe('Replaced hinge');
    expect(row.findings_detail).toEqual({
      parts: [
        { part: 'Hinge 90mm', part_ref: null, quantity: '2', unit: 'each' },
      ],
      meter_readings: [{ meter: 'run-hours', value: '1200', unit: 'h' }],
    });
    expect(db.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(db.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      resource_type: 'MaintenanceCompletion',
    });
  });

  it('refuses a work order with no school and writes nothing', async () => {
    const { prisma, db } = world({ organization_id: null });
    await expect(
      completeWorkOrderAtomic(prisma, ctx, REQUEST, INSPECTOR, body()),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.REQUEST.SCHOOL_REQUIRED' },
    });
    expect(db.maintenance_completions.create).not.toHaveBeenCalled();
  });

  it('does not return a replayed intent recorded at another school', async () => {
    const { prisma, rows, db } = world();
    const dto = body();
    rows.push({
      id: 'c-foreign',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      intent_id: dto.intent_id,
      intent_digest: completionDigest(REQUEST, dto),
    });
    await expect(
      completeWorkOrderAtomic(prisma, ctx, REQUEST, INSPECTOR, dto),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(db.maintenance_completions.create).not.toHaveBeenCalled();
  });

  it('school-local instant follows the tenant timezone across midnight', async () => {
    const { prisma } = world();
    const local = await schoolLocalInstant(
      prisma,
      TENANT,
      new Date('2026-11-10T22:15:00Z'),
    );
    expect(local.date.toISOString().slice(0, 10)).toBe('2026-11-11');
    expect(local.time).toBe('01:15:00');
  });

  it('a new work order binds an asset only inside its own school leaf', async () => {
    const { prisma, db } = world();
    db.assets.findFirst.mockResolvedValueOnce(null);
    await expect(
      resolveMaintenanceAssetId(prisma, TENANT, SCHOOL, ASSET),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ASSET.NOT_FOUND' },
    });
    expect(db.assets.findFirst).toHaveBeenCalledWith({
      where: { id: ASSET, tenant_id: TENANT, organization_id: SCHOOL },
      select: { id: true },
    });
    await expect(
      resolveMaintenanceAssetId(prisma, TENANT, SCHOOL, undefined),
    ).resolves.toBeNull();
  });
});

describe('FR-006 correction retains the original work and approval provenance', () => {
  function withOriginal() {
    const w = world({ status: 'completed' });
    w.rows.push({
      id: ORIGINAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      maintenance_request_id: REQUEST,
      work_order_version: 2,
      performer_ref: PERFORMER,
      accepted_by: INSPECTOR,
      intent_id: '50000000-0000-4000-8000-000000000001',
      supersedes_completion_id: null,
    });
    return w;
  }

  it('is refused for every caller while the capability has no grant source', async () => {
    const { prisma, db } = withOriginal();
    db.profiles.findUnique = jest.fn().mockResolvedValue({ tenant_id: TENANT });
    const service = new MaintenanceCompletionCorrectionService(prisma);
    await expect(
      service.correct(INSPECTOR, REQUEST, correction()),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.ROLE.INSUFFICIENT' },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('appends a superseding row and never updates the original', async () => {
    const { prisma, db, rows } = withOriginal();
    const row: any = await correctCompletionAtomic(
      prisma,
      leaf,
      REQUEST,
      INSPECTOR,
      correction(),
    );
    expect(row).toMatchObject({
      supersedes_completion_id: ORIGINAL,
      organization_id: SCHOOL,
      asset_id: ASSET,
      work_order_version: 2,
    });
    expect(rows.find((r) => r.id === ORIGINAL)).toMatchObject({
      accepted_by: INSPECTOR,
      performer_ref: PERFORMER,
      supersedes_completion_id: null,
    });
    expect(db.maintenance_completions.update).not.toHaveBeenCalled();
    expect(db.maintenance_completions.updateMany).not.toHaveBeenCalled();
    expect(db.maintenance_requests.updateMany).not.toHaveBeenCalled();
    expect(db.audit_logs.create.mock.calls[0][0].data.changes).toMatchObject({
      supersedes_completion_id: ORIGINAL,
      original_accepted_by: INSPECTOR,
    });
  });

  it('refuses correcting a completion that was already corrected (409)', async () => {
    const { prisma, rows } = withOriginal();
    rows.push({
      id: 'c-later',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      maintenance_request_id: REQUEST,
      supersedes_completion_id: ORIGINAL,
      intent_id: 'other',
    });
    await expect(
      correctCompletionAtomic(prisma, leaf, REQUEST, INSPECTOR, correction()),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.COMPLETION.SUPERSEDED' },
    });
  });

  it('refuses a correction bound to another work-order version (409)', async () => {
    const { prisma } = withOriginal();
    await expect(
      correctCompletionAtomic(
        prisma,
        leaf,
        REQUEST,
        INSPECTOR,
        correction({ workOrderVersion: 3 }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.WORK_ORDER.STALE' },
    });
  });

  it('refuses a correction without an accepted inspection and writes nothing', async () => {
    const { prisma, db } = withOriginal();
    await expect(
      correctCompletionAtomic(
        prisma,
        leaf,
        REQUEST,
        INSPECTOR,
        correction({ inspectionAccepted: false }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with a different body (409) and replays the same body', async () => {
    const { prisma, db } = withOriginal();
    const first: any = await correctCompletionAtomic(
      prisma,
      leaf,
      REQUEST,
      INSPECTOR,
      correction(),
    );
    const again = await correctCompletionAtomic(
      prisma,
      leaf,
      REQUEST,
      INSPECTOR,
      correction(),
    );
    expect(again).toBe(first);
    await expect(
      correctCompletionAtomic(
        prisma,
        leaf,
        REQUEST,
        INSPECTOR,
        correction({ nextDueRule: 'six-monthly' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(db.maintenance_completions.create).toHaveBeenCalledTimes(1);
  });
});

describe('FR-006 asset-scoped maintenance read', () => {
  it('is refused for every caller while asset.maintenance.read has no grant', async () => {
    const db: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      assets: { findFirst: jest.fn() },
    };
    const service = new AssetMaintenanceService(db as PrismaService);
    await expect(
      service.maintenance(INSPECTOR, ASSET, {}),
    ).rejects.toMatchObject({ response: { code: 'AUTH.ROLE.INSUFFICIENT' } });
    expect(db.assets.findFirst).not.toHaveBeenCalled();
  });

  it('predicates tenant, school leaf and asset, links the chain and keeps a missing cost unknown', async () => {
    const at = new Date('2026-11-10T08:30:00Z');
    const db: any = {
      assets: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: ASSET, organization_id: SCHOOL }),
      },
      maintenance_requests: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: REQUEST,
            title: 'Door',
            status: 'completed',
            priority: 'normal',
            work_order_version: 2,
            created_at: at,
            completed_at: at,
          },
        ]),
      },
      maintenance_completions: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: ORIGINAL,
            maintenance_request_id: REQUEST,
            work_order_version: 2,
            performer_ref: PERFORMER,
            performed_at: at,
            performed_local_date: null,
            performed_local_time: null,
            performed_timezone: null,
            findings: null,
            findings_detail: null,
            cost_amount: null,
            cost_currency: null,
            finance_ref: 'F',
            inspection_ref: 'I',
            next_due_rule: 'annual',
            accepted_by: INSPECTOR,
            accepted_at: at,
            supersedes_completion_id: null,
            created_at: at,
          },
          {
            id: 'c-2',
            maintenance_request_id: REQUEST,
            work_order_version: 2,
            performer_ref: PERFORMER,
            performed_at: at,
            performed_local_date: at,
            performed_local_time: '11:30:00',
            performed_timezone: 'Africa/Nairobi',
            findings: null,
            findings_detail: null,
            cost_amount: { toString: () => '130.0000' },
            cost_currency: 'ZAR',
            finance_ref: 'F',
            inspection_ref: 'I',
            next_due_rule: 'annual',
            accepted_by: INSPECTOR,
            accepted_at: at,
            supersedes_completion_id: ORIGINAL,
            created_at: at,
          },
        ]),
      },
    };
    const page = await readAssetMaintenance(db, leaf, ASSET, {});
    expect(db.assets.findFirst.mock.calls[0][0].where).toEqual({
      id: ASSET,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
    expect(
      db.maintenance_requests.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      asset_id: ASSET,
    });
    expect(
      db.maintenance_completions.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
    expect(
      db.maintenance_requests.findMany.mock.calls[0][0].take,
    ).toBeLessThanOrEqual(101);
    const [first, second] = page.items[0].completions;
    expect(first.cost).toEqual({ amount: null, currency: null });
    expect(first.superseded_by_completion_id).toBe('c-2');
    expect(second.cost).toEqual({ amount: '130.0000', currency: 'ZAR' });
    expect(page.chains_complete).toBe(true);
  });
});
