import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AppRole } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from './boarding-welfare-event.helper';
import { getDormitoryDashboard } from './boarding-dormitory-dashboard.helper';
import { BoardingWelfareEventController } from './boarding-welfare-event.controller';
import { RecordWelfareEventDto } from './dto/boarding-welfare.dto';

/**
 * BP-BOARDING-WELFARE-001 (US-06.9 / FR-009). Behaviour proof against an
 * in-memory fake of the student, welfare-event, dormitory and audit rows.
 */
describe('BPA-BOARDING US-06.9 / FR-009 welfare support (BP-BOARDING-WELFARE-001)', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const LEARNER = '5e0c1f00-0000-4000-8000-000000000001';
  const OTHER_LEARNER = '5e0c1f00-0000-4000-8000-000000000002';
  const MATRON = 'matron-1';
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
      findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
        rows.filter((r) => matches(r, where)).map((r) => ({ ...r })),
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const created = {
          id: `row-${rows.length + 1}`,
          created_at: new Date('2026-03-25T09:00:00Z'),
          escalation_status: 'NOT_ESCALATED',
          grants_authority: false,
          ...data,
        };
        rows.push(created);
        return { ...created };
      }),
    };
  }

  function makeDb() {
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
    const events: Row[] = [];
    const audits: Row[] = [];
    const dormitories = {
      findFirst: jest.fn(async () => ({
        id: 'd1',
        name: 'North',
        capacity: 20,
      })),
    };
    const tx = {
      students: table(students),
      boarding_welfare_events: table(events),
      audit_logs: table(audits),
      $queryRaw: jest.fn(async () => [{ id: LEARNER }]),
    };
    const prisma = asPrisma({
      ...tx,
      dormitories,
      dormitory_rooms: { count: jest.fn(async () => 0) },
      bed_allocations: { count: jest.fn(async () => 0) },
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

  it('US-06.9 / FR-009 records a welfare event with an audit fact and replays it by intent (BP-BOARDING-WELFARE-001)', async () => {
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

  it('FR-009 refuses any field that would grant disciplinary or clinical authority (BP-BOARDING-WELFARE-001)', async () => {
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
      'd1',
      SCOPE,
    );
    expect(JSON.stringify(dashboard)).not.toContain(DETAIL);
    expect(JSON.stringify(dashboard)).not.toMatch(/welfare|counsel/i);
    expect(db.welfare.findMany).not.toHaveBeenCalled();
  });

  it('US-06.9 / FR-009 lets only the audience read, audits each read and answers others with not-found (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb();
    await recordWelfareEvent(db.prisma, TENANT, MATRON, dto(), SCOPE);
    await recordWelfareEvent(
      db.prisma,
      TENANT,
      MATRON,
      dto({ intent_id: INTENT_B, learner_id: OTHER_LEARNER }),
      SCOPE,
    );

    const rows = await listWelfareEvents(
      db.prisma,
      TENANT,
      MATRON,
      LEARNER,
      25,
      ['matron' as AppRole],
      SCOPE,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ detail: DETAIL, student_id: LEARNER });
    expect(db.audits.at(-1)).toMatchObject({
      action: 'boarding.welfare.read',
      changes: { returned: 1 },
    });

    const auditsBefore = db.audits.length;
    for (const role of ['admin', 'principal', 'teacher'] as AppRole[]) {
      await expect(
        listWelfareEvents(
          db.prisma,
          TENANT,
          MATRON,
          LEARNER,
          25,
          [role],
          SCOPE,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    expect(db.audits).toHaveLength(auditsBefore);
  });

  it('US-06.9 / FR-009 answers an out-of-school learner or a foreign-school read with the same not-found (INV-AUTHZ-025)', async () => {
    const db = makeDb();
    await expect(
      recordWelfareEvent(db.prisma, TENANT, MATRON, dto(), OTHER_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      listWelfareEvents(
        db.prisma,
        TENANT,
        MATRON,
        LEARNER,
        25,
        ['matron' as AppRole],
        OTHER_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.events).toHaveLength(0);
  });

  it('US-06.9 / FR-009 route records and reads only through the audience-gated controller (BP-BOARDING-WELFARE-AC-001)', async () => {
    const db = makeDb();
    const controller = new BoardingWelfareEventController(db.prisma);
    const req = {
      user: { tenant_id: TENANT, sub: MATRON },
      organizationScope: SCOPE,
      authorizedRoles: ['matron' as AppRole],
    } as RoleScopedRequest;
    const created = await controller.recordWelfareEvent(dto(), req);
    expect(created).toMatchObject({ student_id: LEARNER });
    const listed = await controller.listWelfareEvents(LEARNER, 10, req);
    expect(listed).toHaveLength(1);
  });
});
