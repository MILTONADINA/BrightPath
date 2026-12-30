import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingExeatCustodyController } from './boarding-exeat-custody.controller';
import { BoardingExeatReviewController } from './boarding-exeat-review.controller';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingController } from './boarding.controller';
import { PrismaService } from '../prisma/prisma.service';
import { getDormitoryDashboard } from './boarding-dormitory-dashboard.helper';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from './boarding-welfare-event.helper';

describe('canonical matron welfare authorization profile', () => {
  const dashboardHandlers = [
    BoardingMessController.prototype.getStats,
    BoardingController.prototype.findAllDormitories,
    BoardingAllocationsController.prototype.findAllocations,
    BoardingExeatMessController.prototype.createExeat,
    BoardingExeatMessController.prototype.findExeats,
    // The approve/reject routes were merged into one leave decision route (FR-005).
    BoardingExeatReviewController.prototype.decideLeave,
    BoardingExeatCustodyController.prototype.recordExeatReturn,
  ];

  it('grants MATRON every dashboard API while preserving admin and denying unrelated support', () => {
    expect(dashboardHandlers).not.toHaveLength(0);
    for (const handler of dashboardHandlers) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).not.toHaveLength(0);
      expect(roles).toContain(UserRole.MATRON);
      expect(roles).toContain(UserRole.ADMIN);
      expect(roles).not.toContain(UserRole.COOK);
    }
  });
});

/**
 * BPA-BOARDING D3 (feature 06) welfare: the real dormitory dashboard and
 * welfare-event helpers against stateful in-memory tables. A welfare detail
 * recorded by the matron never reaches the dashboard or staff who lack the
 * learner's welfare capability.
 */
describe('BPA-BOARDING D3', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const DORM = 'dorm-1';
  const OTHER_DORM = 'dorm-2';
  const LEARNER = 'learner-1';
  const MATRON = 'matron-1';
  const OTHER_STAFF = 'warden-other-dorm';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const DETAIL = 'Asthma episode at night; counselling referral discussed';
  type Row = Record<string, unknown>;

  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value !== null && typeof value === 'object') {
        if ('in' in (value as Row)) {
          return ((value as Row).in as unknown[]).includes(row[key]);
        }
        return true; // relation filters: fixture rows are live and in scope
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });

  function table(rows: Row[]) {
    return {
      rows,
      findFirst: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
        rows.filter((r) => matches(r, where)),
      ),
      count: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: `row-${rows.length + 1}`,
          created_at: new Date(),
          ...data,
        };
        rows.push(row);
        return row;
      }),
    };
  }

  function world() {
    const db = {
      students: table([
        { id: LEARNER, tenant_id: TENANT, organization_id: ORG },
      ]),
      dormitories: table([
        {
          id: DORM,
          tenant_id: TENANT,
          organization_id: ORG,
          name: 'Hall A',
          capacity: 40,
        },
      ]),
      dormitory_rooms: table([
        { id: 'room-1', tenant_id: TENANT, dormitory_id: DORM },
      ]),
      bed_allocations: table([
        {
          id: 'placement-1',
          tenant_id: TENANT,
          organization_id: ORG,
          dormitory_id: DORM,
          student_id: LEARNER,
          status: 'occupied',
        },
      ]),
      exeat_requests: table([]),
      boarding_welfare_assignments: table([
        {
          tenant_id: TENANT,
          organization_id: ORG,
          dormitory_id: DORM,
          staff_user_id: MATRON,
          capability: 'WELFARE_WRITE',
          revoked_at: null,
        },
        {
          tenant_id: TENANT,
          organization_id: ORG,
          dormitory_id: DORM,
          staff_user_id: MATRON,
          capability: 'WELFARE_READ',
          revoked_at: null,
        },
        {
          tenant_id: TENANT,
          organization_id: ORG,
          dormitory_id: OTHER_DORM,
          staff_user_id: OTHER_STAFF,
          capability: 'WELFARE_READ',
          revoked_at: null,
        },
      ]),
      boarding_welfare_events: table([]),
      audit_logs: table([]),
      $queryRaw: jest.fn(async () => [{ id: LEARNER }]),
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (tx: typeof db) => unknown) => fn(db)),
    } as unknown as PrismaService;
    return { db, prisma };
  }

  it('BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail', async () => {
    const w = world();

    // The matron in the purpose-limited audience records the support event.
    const event = (await recordWelfareEvent(
      w.prisma,
      TENANT,
      MATRON,
      {
        intent_id: 'intent-welfare-1',
        learner_id: LEARNER,
        category: 'HEALTH_SUPPORT',
        detail: DETAIL,
      } as never,
      SCOPE,
    )) as Row;
    expect(event).toMatchObject({ student_id: LEARNER, detail: DETAIL });
    // Recording grants no disciplinary/clinical authority and does not escalate.
    const created = w.db.boarding_welfare_events.create.mock.calls[0][0] as {
      data: Row;
    };
    expect(Object.keys(created.data).sort()).toEqual(
      [
        'category',
        'detail',
        'intent_id',
        'organization_id',
        'recorded_by',
        'student_id',
        'tenant_id',
      ].sort(),
    );
    expect(w.db.audit_logs.rows).toEqual([
      expect.objectContaining({
        action: 'boarding.welfare_event.record',
        changes: { student_id: LEARNER, organization_id: ORG },
      }),
    ]);
    expect(JSON.stringify(w.db.audit_logs.rows)).not.toContain(DETAIL);

    // The dormitory dashboard shows counts only: no welfare/health/conduct detail.
    const dashboard = await getDormitoryDashboard(
      w.prisma,
      TENANT,
      DORM,
      SCOPE,
    );
    const shown = JSON.stringify(dashboard);
    expect(shown).not.toContain(DETAIL);
    expect(shown).not.toContain('HEALTH_SUPPORT');
    expect(shown).not.toContain(LEARNER);
    expect(w.db.boarding_welfare_events.findMany).not.toHaveBeenCalled();
    expect(w.db.boarding_welfare_events.count).not.toHaveBeenCalled();
    expect(dashboard.counts).toMatchObject({ placements: 1, capacity: 40 });

    // Other staff outside the learner's welfare audience cannot read the event.
    await expect(
      listWelfareEvents(
        w.prisma,
        TENANT,
        OTHER_STAFF,
        { learner_id: LEARNER } as never,
        SCOPE,
      ),
    ).rejects.toMatchObject({ status: 403 });
    // The matron can, and the read is audited by count only.
    const page = (await listWelfareEvents(
      w.prisma,
      TENANT,
      MATRON,
      { learner_id: LEARNER } as never,
      SCOPE,
    )) as { data: Row[] };
    expect(page.data).toHaveLength(1);
    expect(w.db.audit_logs.rows[1]).toMatchObject({
      action: 'boarding.welfare.read',
      changes: { returned: 1 },
    });
  });
});
