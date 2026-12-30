import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertPatchDoesNotComplete,
  completeWorkOrderAtomic,
} from './maintenance-completion.helper';
import { type MaintenanceActorContext } from './maintenance-scope.helper';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { UpdateMaintenanceRequestDto } from './dto/maintenance.dto';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const REQUEST = '20000000-0000-4000-8000-000000000001';
const PERFORMER = '40000000-0000-4000-8000-000000000001';
const INSPECTOR = '40000000-0000-4000-8000-000000000002';
const ctx: MaintenanceActorContext = {
  tenantId: TENANT,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

function completion(over: Partial<CompleteWorkOrderDto> = {}) {
  return Object.assign(new CompleteWorkOrderDto(), {
    intent_id: '50000000-0000-4000-8000-000000000001',
    workOrderVersion: 2,
    performerRef: PERFORMER,
    performedAt: '2026-11-10T08:30:00Z',
    findings: 'Replaced hinge; meter 1200',
    cost: { amount: '125.50', currency: 'ZAR' },
    financeRef: 'FIN-2026-0042',
    inspectionRef: 'INSP-2026-0107',
    inspectionAccepted: true,
    nextDueRule: 'annual',
    ...over,
  });
}

/** One open, out-of-service work order and the tables a completion touches. */
function world() {
  const request = {
    status: 'in_progress',
    work_order_version: 2,
    organization_id: SCHOOL,
    asset_id: null as string | null,
  };
  const completions: Record<string, unknown>[] = [];
  const db: any = {
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: PERFORMER }) },
    maintenance_completions: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          completions.find((c) => c.intent_id === where.intent_id) ?? null,
        ),
      ),
      create: jest.fn(({ data }: any) => {
        const row = { id: `c-${completions.length + 1}`, ...data };
        completions.push(row);
        return Promise.resolve(row);
      }),
    },
    maintenance_requests: {
      findFirst: jest.fn().mockResolvedValue(request),
      updateMany: jest.fn(({ data }: any) => {
        Object.assign(request, data);
        return Promise.resolve({ count: 1 });
      }),
    },
    assets: { update: jest.fn(), updateMany: jest.fn() },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db, request, completions, prisma: db as PrismaService };
}

describe('US-59.3 maintenance completes only from inspected work', () => {
  describe('Scenario: Maintenance completes only with current acceptance evidence', () => {
    it('a completion without acceptance (vendor timeout / uninspected) writes nothing and stays in progress', async () => {
      const { prisma, db, request } = world();
      await expect(
        completeWorkOrderAtomic(
          prisma,
          ctx,
          REQUEST,
          INSPECTOR,
          completion({ inspectionAccepted: false }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
      });
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(db.maintenance_completions.create).not.toHaveBeenCalled();
      expect(request.status).toBe('in_progress');
      expect(db.assets.update).not.toHaveBeenCalled();
      expect(db.assets.updateMany).not.toHaveBeenCalled();
    });

    it('a PATCH cannot set completed', () => {
      expect(() =>
        assertPatchDoesNotComplete(
          Object.assign(new UpdateMaintenanceRequestDto(), {
            status: 'completed',
          }),
        ),
      ).toThrow();
    });

    it('the performer cannot accept their own work', async () => {
      const { prisma, completions } = world();
      await expect(
        completeWorkOrderAtomic(prisma, ctx, REQUEST, PERFORMER, completion()),
      ).rejects.toMatchObject({
        response: { code: 'MAINTENANCE.ACCEPTANCE.SEPARATION_OF_DUTIES' },
      });
      expect(completions).toHaveLength(0);
    });

    it('an independent acceptance binds version, performer, instant, findings, cost, finance, inspection and next-due', async () => {
      const { prisma, request, completions } = world();
      const dto = completion();
      await completeWorkOrderAtomic(prisma, ctx, REQUEST, INSPECTOR, dto);
      expect(request.status).toBe('completed');
      expect(completions[0]).toMatchObject({
        tenant_id: TENANT,
        maintenance_request_id: REQUEST,
        work_order_version: 2,
        performer_ref: PERFORMER,
        findings: 'Replaced hinge; meter 1200',
        cost_amount: '125.50',
        cost_currency: 'ZAR',
        finance_ref: 'FIN-2026-0042',
        inspection_ref: 'INSP-2026-0107',
        next_due_rule: 'annual',
        accepted_by: INSPECTOR,
      });
      // replay returns the original completion, no second row
      await completeWorkOrderAtomic(prisma, ctx, REQUEST, INSPECTOR, dto);
      expect(completions).toHaveLength(1);
    });

    it('a stale work-order version is refused and nothing is completed', async () => {
      const { prisma, request, completions } = world();
      await expect(
        completeWorkOrderAtomic(
          prisma,
          ctx,
          REQUEST,
          INSPECTOR,
          completion({ workOrderVersion: 1 }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'MAINTENANCE.WORK_ORDER.STALE' },
      });
      expect(request.status).toBe('in_progress');
      expect(completions).toHaveLength(0);
    });

    it('the completion query carries tenant and school predicates', async () => {
      const { prisma, db } = world();
      await completeWorkOrderAtomic(
        prisma,
        ctx,
        REQUEST,
        INSPECTOR,
        completion(),
      );
      expect(db.maintenance_requests.findFirst.mock.calls[0][0].where).toEqual({
        id: REQUEST,
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
      });
    });
  });
});
