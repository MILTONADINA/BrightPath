import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from './boarding-welfare-event.helper';
import { getDormitoryDashboard } from './boarding-dormitory-dashboard.helper';
import { BoardingWelfareEventController } from './boarding-welfare-event.controller';
import {
  ListWelfareEventsQueryDto,
  RecordWelfareEventDto,
} from './dto/boarding-welfare.dto';

/**
 * BP-BOARDING-WELFARE-001 (US-06.9 / FR-009). Behaviour proof against an
 * in-memory fake of the student, placement, welfare-assignment, welfare-event,
 * dormitory and audit rows. Authority is a WELFARE_READ / WELFARE_WRITE
 * capability on the learner's placement dormitory (CTO 2026-11-10), never a
 * role label.
 */
describe('BPA-BOARDING US-06.9 / FR-009 welfare support (BP-BOARDING-WELFARE-001)', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const DORM = 'd1';
  const LEARNER = '5e0c1f00-0000-4000-8000-000000000001';
  const OTHER_LEARNER = '5e0c1f00-0000-4000-8000-000000000002';
  const MATRON = 'matron-1';
  const MATRON_NO_GRANT = 'matron-3';
  const DETAIL =
    'Learner reports low mood after bereavement; referred for counselling';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const OTHER_SCOPE = { tenantWide: false, organizationIds: ['school-b'] };
  const INTENT_A = '8a3b2c10-0000-4000-8000-000000000001';
  const INTENT_B = '8a3b2c10-0000-4000-8000-000000000002';

  type Row = Record<string, unknown>;

  /** Test double for the injected client; the helpers only use the members faked above. */
  function asPrisma(fake: object): PrismaService {
    return fake as PrismaService;
  }

  function matches(row: Row, where: Row | undefined): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'OR' && Array.isArray(value)) {
        return value.some((part: Row) => matches(row, part));
      }
      if (key === 'endings' && value && typeof value === 'object') {
        const none = Reflect.get(value, 'none');
        const endings = row.endings;
        return (
          !Array.isArray(endings) ||
          !endings.some((end: Row) => matches(end, none))
        );
      }
      if (value && typeof value === 'object' && 'lte' in value) {
        return (
          row[key] instanceof Date && row[key] <= Reflect.get(value, 'lte')
        );
      }
      if (value && typeof value === 'object' && 'gt' in value) {
        return row[key] instanceof Date && row[key] > Reflect.get(value, 'gt');
      }
      if (value && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });
  }

  function table(rows: Row[]) {
    return {
      findFirst: jest.fn(async ({ where }: { where?: Row } = {}) => {
        const hit = rows.find((r) => matches(r, where));
        return hit ? { ...hit } : null;
      }),
      findMany: jest.fn(
        async ({ where, take }: { where?: Row; take?: number } = {}) => {
          const hits = rows
            .filter((r) => matches(r, where))
            .map((r) => ({ ...r }));
          return take === undefined ? hits : hits.slice(0, take);
        },
      ),
      count: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const created = {
          id: `row-${rows.length + 1}`,
          created_at: new Date(Date.UTC(2026, 2, 25, 9, 0, rows.length)),
          escalation_status: 'NOT_ESCALATED',
          grants_authority: false,
          ...data,
        };
        rows.push(created);
        return { ...created };
      }),
    };
  }

  /** Placement lookup: the fake models only tenant, learner and status. */
  function placementTable(placements: Row[]) {
    return {
      findFirst: jest.fn(async ({ where }: { where?: Row } = {}) => {
        const hit = placements.find(
          (r) =>
            r.tenant_id === where?.tenant_id &&
            r.student_id === where?.student_id &&
            r.status === where?.status,
        );
        return hit ? { dormitory_id: hit.dormitory_id } : null;
      }),
    };
  }

  function grant(
    staff: string,
    capability: 'WELFARE_READ' | 'WELFARE_WRITE',
    extra: Row = {},
  ): Row {
    return {
      id: `grant-${staff}-${capability}`,
      tenant_id: TENANT,
      organization_id: ORG,
      dormitory_id: DORM,
      staff_user_id: staff,
      capability,
      granted_by: 'principal-1',
      granted_at: new Date('2026-01-01'),
      effective_to: null,
      revoked_at: null,
      ...extra,
    };
  }

  function makeDb(
    grants: Row[] = [
      grant(MATRON, 'WELFARE_READ'),
      grant(MATRON, 'WELFARE_WRITE'),
    ],
  ) {
    const students: Row[] = [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      },
      {
        id: OTHER_LEARNER,
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      },
    ];
    const placements: Row[] = [
      {
        tenant_id: TENANT,
        student_id: LEARNER,
        dormitory_id: DORM,
        status: 'occupied',
      },
    ];
    const events: Row[] = [];
    const audits: Row[] = [];
    const assignments: Row[] = [...grants];
    const dormitories = {
      findFirst: jest.fn(async () => ({
        id: DORM,
        name: 'North',
        capacity: 20,
      })),
    };
    const bedAllocations = placementTable(placements);
    const tx = {
      students: table(students),
      bed_allocations: bedAllocations,
      boarding_welfare_assignments: table(assignments),
      boarding_welfare_events: table(events),
      audit_logs: table(audits),
      $queryRaw: jest.fn(async () => [{ id: LEARNER }]),
    };
    const prisma = asPrisma({
      ...tx,
      dormitories,
      dormitory_rooms: { count: jest.fn(async () => 0) },
      bed_allocations: {
        ...bedAllocations,
        count: jest.fn(async () => 0),
      },
      exeat_requests: { count: jest.fn(async () => 0) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    });
    return {
      prisma,
      events,
      audits,
      students,
      welfare: tx.boarding_welfare_events,
    };
  }

  const dto = (overrides: Partial<RecordWelfareEventDto> = {}) => ({
    intent_id: INTENT_A,
    learner_id: LEARNER,
    category: 'COUNSELLING_SUPPORT' as const,
    detail: DETAIL,
    ...overrides,
  });

  it('US-06.9 / FR-009 records a welfare event with WELFARE_WRITE, an audit fact and replays it by intent (BP-BOARDING-WELFARE-001)', async () => {
    const db = makeDb();
    const first = await recordWelfareEvent(
      db.prisma,
      TENANT,
      MATRON,
      dto(),
      SCOPE,
    );
    expect(first).toMatchObject({
      student_id: LEARNER,
      category: 'COUNSELLING_SUPPORT',
      escalation_status: 'NOT_ESCALATED',
      recorded_by: MATRON,
    });
    expect(db.audits.map((a) => a.action)).toContain(
      'boarding.welfare_event.record',
    );
    const replay = await recordWelfareEvent(
      db.prisma,
      TENANT,
      MATRON,
      dto(),
      SCOPE,
    );
    expect(replay.id).toBe(first.id);
    expect(db.events).toHaveLength(1);
    await expect(
      recordWelfareEvent(
        db.prisma,
        TENANT,
        MATRON,
        dto({ detail: 'Different detail' }),
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'INTENT_CONFLICT' } });
  });

  it('US-06.9 / FR-009 refuses a write without the WELFARE_WRITE capability, whatever the role label (BP-BOARDING-WELFARE-AC-001)', async () => {
    const readOnly = makeDb([grant(MATRON, 'WELFARE_READ')]);
    await expect(
      recordWelfareEvent(readOnly.prisma, TENANT, MATRON, dto(), SCOPE),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const noGrant = makeDb([]);
    await expect(
      recordWelfareEvent(noGrant.prisma, TENANT, MATRON_NO_GRANT, dto(), SCOPE),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(readOnly.events).toHaveLength(0);
    expect(noGrant.events).toHaveLength(0);
  });

  it('US-06.9 / FR-009 refuses any field that would grant disciplinary or clinical authority (BP-BOARDING-WELFARE-001)', async () => {
    for (const extra of [
      { disciplinary_action: 'SUSPEND' },
      { clinical_authority: true },
      { grants_authority: true },
    ]) {
      const payload = plainToInstance(RecordWelfareEventDto, {
        ...dto(),
        ...extra,
      });
      const errors = await validate(payload, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.length).toBeGreaterThan(0);
    }
    const valid = plainToInstance(RecordWelfareEventDto, dto());
    expect(
      await validate(valid, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
  });

  it('US-06.9 / FR-009 keeps the dormitory dashboard free of welfare detail and never reads welfare rows (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb();
    await recordWelfareEvent(db.prisma, TENANT, MATRON, dto(), SCOPE);
    const dashboard = await getDormitoryDashboard(
      db.prisma,
      TENANT,
      DORM,
      SCOPE,
    );
    expect(JSON.stringify(dashboard)).not.toContain(DETAIL);
    expect(JSON.stringify(dashboard)).not.toMatch(/welfare|counsel/i);
    expect(db.welfare.findMany).not.toHaveBeenCalled();
  });

  it('US-06.9 / FR-009 reads a page only with WELFARE_READ, audits the read, and denies a role label without the capability (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb([
      grant(MATRON, 'WELFARE_READ'),
      grant(MATRON, 'WELFARE_WRITE'),
    ]);
    await recordWelfareEvent(db.prisma, TENANT, MATRON, dto(), SCOPE);

    const page = await listWelfareEvents(
      db.prisma,
      TENANT,
      MATRON,
      { learner_id: LEARNER, limit: 25 },
      SCOPE,
    );
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({ detail: DETAIL, student_id: LEARNER });
    expect(page.meta).toMatchObject({ hasMore: false, nextCursor: null });
    expect(db.audits.at(-1)).toMatchObject({
      action: 'boarding.welfare.read',
      changes: { returned: 1 },
    });

    const auditsBefore = db.audits.length;
    await expect(
      listWelfareEvents(
        db.prisma,
        TENANT,
        MATRON_NO_GRANT,
        { learner_id: LEARNER },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.audits).toHaveLength(auditsBefore);
  });

  it('US-06.9 / FR-009 refuses a read once the grant is revoked (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb([
      grant(MATRON, 'WELFARE_READ', {
        revoked_at: new Date('2026-03-26T00:00:00Z'),
      }),
    ]);
    await expect(
      listWelfareEvents(
        db.prisma,
        TENANT,
        MATRON,
        { learner_id: LEARNER },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('US-06.9 / FR-009 returns a keyset page of at most the requested limit with a next cursor (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb();
    await recordWelfareEvent(db.prisma, TENANT, MATRON, dto(), SCOPE);
    await recordWelfareEvent(
      db.prisma,
      TENANT,
      MATRON,
      dto({ intent_id: INTENT_B }),
      SCOPE,
    );
    const page = await listWelfareEvents(
      db.prisma,
      TENANT,
      MATRON,
      { learner_id: LEARNER, limit: 1 },
      SCOPE,
    );
    expect(page.data).toHaveLength(1);
    expect(page.meta).toMatchObject({ limit: 1, hasMore: true });
    expect(typeof page.meta.nextCursor).toBe('string');
  });

  it('US-06.9 / FR-009 tells nothing apart about an out-of-school learner and an unknown one (INV-AUTHZ-025)', async () => {
    const db = makeDb();
    // No duty in that scope: the record refusal comes before any learner read.
    for (const changes of [{}, { learner_id: 'unknown-learner' }]) {
      await expect(
        recordWelfareEvent(
          db.prisma,
          TENANT,
          MATRON,
          { ...dto(), ...changes },
          OTHER_SCOPE,
        ),
      ).rejects.toMatchObject({
        message: 'Welfare capability required for this learner',
      });
    }
    await expect(
      listWelfareEvents(
        db.prisma,
        TENANT,
        MATRON,
        { learner_id: LEARNER },
        OTHER_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.events).toHaveLength(0);
  });

  it('US-06.9 / FR-009 caps the read query at 100 per page (BP-BOARDING-WELFARE-AC-001)', async () => {
    const tooMany = plainToInstance(ListWelfareEventsQueryDto, {
      learner_id: LEARNER,
      limit: 101,
    });
    expect(
      await validate(tooMany, { whitelist: true, forbidNonWhitelisted: true }),
    ).not.toHaveLength(0);
    const ok = plainToInstance(ListWelfareEventsQueryDto, {
      learner_id: LEARNER,
      limit: 100,
    });
    expect(
      await validate(ok, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
  });

  it('US-06.9 / FR-009 route records and reads only through the capability-checked controller (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb();
    const controller = new BoardingWelfareEventController(db.prisma);
    const req = {
      user: { tenant_id: TENANT, sub: MATRON },
      organizationScope: SCOPE,
      authorizedRoles: ['matron'],
    } as never;
    const created = await controller.recordWelfareEvent(dto(), req);
    expect(created).toMatchObject({ student_id: LEARNER });
    const listed = await controller.listWelfareEvents(
      { learner_id: LEARNER, limit: 10 },
      req,
    );
    expect(listed.data).toHaveLength(1);

    const denied = {
      user: { tenant_id: TENANT, sub: MATRON_NO_GRANT },
      organizationScope: SCOPE,
      authorizedRoles: ['matron'],
    } as never;
    await expect(
      controller.listWelfareEvents({ learner_id: LEARNER }, denied),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
