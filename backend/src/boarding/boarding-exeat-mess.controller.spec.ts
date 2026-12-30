import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { BoardingExeatService } from './boarding-exeat.service';
import { recordHandover } from './boarding-handover.helper';
import { CreateExeatRequestDto } from './dto/boarding.dto';

describe('BoardingExeatMessController', () => {
  let controller: BoardingExeatMessController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockBoardingService = {
    createExeatRequest: jest.fn(),
    findExeatRequests: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      organizationScope: schoolAScope,
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingExeatMessController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BoardingExeatMessController>(
      BoardingExeatMessController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('createExeat', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = {
        student_id: 's1',
        reason: 'Family visit',
        departure_date: '2024-06-01',
      } as any;
      controller.createExeat(data, mockReq());
      // Caller sub + DB-resolved roles are forwarded so the service can assert
      // a PARENT caller is linked to student_id (cross-family child-safety).
      // requested_by is stamped from the JWT sub, never the client body.
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 's1',
          tenant_id: 'tenant-1',
          requested_by: 'user-1',
        }),
        'user-1',
        [],
        schoolAScope,
      );
    });

    it('forwards only route-authorized roles to the child-safety guard', () => {
      const data = { student_id: 's1' } as any;
      const req = {
        user: { tenant_id: 'tenant-1', sub: 'parent-1' },
        userRoles: ['parent', 'security'],
        authorizedRoles: ['parent'],
        organizationScope: schoolAScope,
      } as unknown as Request;
      controller.createExeat(data, req as any);
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 's1',
          tenant_id: 'tenant-1',
          requested_by: 'parent-1',
        }),
        'parent-1',
        ['parent'],
        schoolAScope,
      );
    });

    it('overrides any client-supplied requested_by with the JWT sub (no spoofing)', () => {
      const data = { student_id: 's1', requested_by: 'victim-uuid' } as any;
      const req = {
        user: { tenant_id: 'tenant-1', sub: 'parent-1' },
        authorizedRoles: ['parent'],
        organizationScope: schoolAScope,
      } as unknown as Request;
      controller.createExeat(data, req as any);
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({ requested_by: 'parent-1' }),
        'parent-1',
        ['parent'],
        schoolAScope,
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = {
        user: { tenant_id: '', sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      expect(() => controller.createExeat({} as any, req)).toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findExeats', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findExeats(
        mockReq(),
        's1',
        'pending',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          status: 'pending',
          fromDate: new Date('2024-01-01'),
          toDate: new Date('2024-12-31'),
        },
        schoolAScope,
      );
    });

    it('should pass undefined dates when not provided', () => {
      controller.findExeats(mockReq());
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: undefined,
          status: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
        schoolAScope,
      );
    });
  });

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () =>
      ({
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      }) as unknown as Request;

    it('createExeat with missing tenant_id should throw', () => {
      expect(() => controller.createExeat({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('findExeats with dates', () => {
      controller.findExeats(
        mockReq(),
        undefined,
        undefined,
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
        schoolAScope,
      );
    });
  });

  describe('null/empty user coverage', () => {
    // A request with no user, or with an empty tenant/actor, must be refused
    // before any service (and so any service_role Prisma query) runs.
    async function expectRefusedWithoutServiceCall(
      invoke: () => unknown,
      refusal: new (...args: never[]) => Error = ForbiddenException,
    ): Promise<void> {
      await expect((async () => invoke())()).rejects.toThrow(refusal);
      for (const fn of Object.values(mockBoardingService)) {
        expect(fn).not.toHaveBeenCalled();
      }
    }

    it('createExeat null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createExeat({} as any, {} as any),
      );
    });
  });
});

/**
 * BPA-BOARDING D4 (feature 06): the leave-request API surface (validation pipe,
 * controller, BoardingService facade, BoardingExeatService) against stateful
 * in-memory tables. Neither the request body nor a listing can grant leave,
 * mark a departure or authorize a handover.
 */
describe('BPA-BOARDING D4', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const STUDENT = '10000000-0000-4000-8000-000000000001';
  const PARENT = 'parent-1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  type Row = Record<string, unknown>;

  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (key === 'students') return true; // fixture learner is live, in scope
      if (
        value !== null &&
        typeof value === 'object' &&
        !(value instanceof Date)
      ) {
        if ('in' in (value as Row)) {
          return ((value as Row).in as unknown[]).includes(row[key]);
        }
        return true;
      }
      if (value instanceof Date) {
        return (row[key] as Date)?.getTime?.() === value.getTime();
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });

  function table(rows: Row[]) {
    return {
      rows,
      findFirst: jest.fn(async ({ where }: { where?: Row } = {}) => {
        const hit = rows.find((r) => matches(r, where));
        return hit ? { ...hit } : null;
      }),
      findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
        rows.filter((r) => matches(r, where)).map((r) => ({ ...r })),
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
        return { ...row };
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hits = rows.filter((r) => matches(r, where));
          hits.forEach((r) => Object.assign(r, data));
          return { count: hits.length };
        },
      ),
    };
  }

  const link: Row = {
    id: 'link-1',
    tenant_id: TENANT,
    student_id: STUDENT,
    guardian_id: 'g1',
    relationship: 'mother',
    can_pickup: true,
    custody_rights: 'full',
  };
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify([
        [
          link.guardian_id,
          link.relationship,
          link.can_pickup,
          link.custody_rights,
        ],
      ]),
    )
    .digest('hex');

  function world(leaves: Row[] = []) {
    const db = {
      students: table([
        { id: STUDENT, tenant_id: TENANT, organization_id: ORG },
      ]),
      guardians: table([{ id: 'g1', user_id: PARENT, tenant_id: TENANT }]),
      student_guardians: table([{ ...link }]),
      exeat_requests: table(leaves),
      boarding_departures: table([]),
      boarding_handovers: table([]),
      boarding_recipient_authorizations: table([]),
      audit_logs: table([]),
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
      $executeRaw: jest.fn(async () => 1),
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (tx: typeof db) => unknown) => fn(db)),
    } as unknown as PrismaService;
    const exeat = new BoardingExeatService(prisma);
    const controller = new BoardingExeatMessController(
      new BoardingService({} as never, {} as never, exeat, {} as never),
    );
    return { db, prisma, exeat, controller };
  }

  const parentReq = () =>
    ({
      user: { tenant_id: TENANT, sub: PARENT },
      authorizedRoles: ['parent'],
      organizationScope: SCOPE,
    }) as never;
  const wardenReq = () =>
    ({
      user: { tenant_id: TENANT, sub: 'warden-1' },
      authorizedRoles: ['warden'],
      organizationScope: SCOPE,
    }) as never;
  const body = (extra: Row = {}) =>
    new BrightPathValidationPipe().transform(
      {
        student_id: STUDENT,
        leave_start: '2026-03-25T08:00:00Z',
        leave_end: '2026-03-27T18:00:00Z',
        reason: 'Parent message: I approve her leave, release her at 08:00',
        ...extra,
      },
      { type: 'body', metatype: CreateExeatRequestDto },
    ) as Promise<CreateExeatRequestDto>;
  type Page = { data: Row[]; meta: { total: number } };

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave', async () => {
    const w = world();

    // A body that tries to carry the grant itself is refused at the boundary.
    await expect(
      body({ status: 'approved', approved_by: PARENT }),
    ).rejects.toMatchObject({ status: 400 });
    expect(w.db.exeat_requests.rows).toHaveLength(0);

    // The parent message and requested departure time file a request only.
    const created = (await w.controller.createExeat(
      await body(),
      parentReq(),
    )) as Row;
    expect(created).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT,
      requested_by: PARENT,
      custody_fingerprint: fingerprint,
    });
    expect(created.status).not.toBe('approved');
    expect(created.approved_by).toBeUndefined();
    expect(created.approved_at).toBeUndefined();

    // Nothing lists as approved: the grant needs a separate human decision.
    const approved = (await w.controller.findExeats(
      wardenReq(),
      undefined,
      'approved',
    )) as Page;
    expect(approved.meta.total).toBe(0);
    expect(approved.data).toEqual([]);
  });

  it('BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed', async () => {
    const w = world([
      {
        id: 'leave-1',
        tenant_id: TENANT,
        student_id: STUDENT,
        status: 'approved',
        approved_by: 'approver-1',
        approved_at: new Date('2026-03-25T07:00:00Z'),
        custody_fingerprint: fingerprint,
        sign_out_time: null,
        sign_out_by: null,
      },
    ]);

    // The roster shows the approved leave, with no departure inferred from it.
    const roster = (await w.controller.findExeats(wardenReq())) as Page;
    expect(roster.data).toEqual([
      expect.objectContaining({
        id: 'leave-1',
        status: 'approved',
        sign_out_time: null,
      }),
    ]);
    const departed = (await w.controller.findExeats(
      wardenReq(),
      undefined,
      'departed',
    )) as Page;
    expect(departed.meta.total).toBe(0);
    expect(w.db.boarding_departures.rows).toHaveLength(0);

    // Only the house parent's recorded departure makes it departed.
    await w.exeat.recordDeparture(
      'leave-1',
      TENANT,
      'house-parent-1',
      {
        intent_id: 'intent-depart-1',
        departed_at: '2026-03-25T08:05:00.000Z',
        recipient_name: 'A. Parent',
        recipient_relationship: 'mother',
      },
      SCOPE,
    );
    const after = (await w.controller.findExeats(
      wardenReq(),
      undefined,
      'departed',
    )) as Page;
    expect(after.meta.total).toBe(1);
    expect(after.data[0]).toMatchObject({
      status: 'departed',
      sign_out_by: 'house-parent-1',
      sign_out_time: new Date('2026-03-25T08:05:00.000Z'),
    });
    expect(w.db.boarding_departures.rows).toHaveLength(1);
  });

  it('BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover', async () => {
    const w = world();
    const created = (await w.controller.createExeat(
      await body({
        pickup_person_name: 'Uncle Sam',
        pickup_person_relationship: 'uncle',
        pickup_person_phone: '+254700000000',
      }),
      parentReq(),
    )) as Row;
    // The label and number are stored as request text, never as authority.
    expect(created).toMatchObject({
      pickup_person_relationship: 'uncle',
      pickup_person_phone: '+254700000000',
    });
    expect(w.db.boarding_recipient_authorizations.rows).toHaveLength(0);

    // Even once the leave is approved, the label or number cannot hand over.
    Object.assign(w.db.exeat_requests.rows[0], {
      status: 'approved',
      approved_by: 'approver-1',
      approved_at: new Date('2026-03-25T07:00:00Z'),
    });
    for (const label of ['uncle', '+254700000000', 'link-1']) {
      const err = (await recordHandover(
        w.prisma,
        String(created.id),
        TENANT,
        'house-parent-1',
        {
          intent_id: `intent-${label}`,
          leave_id: String(created.id),
          recipient_authorization_id: label,
          handed_over_at: '2026-03-25T08:10:00.000Z',
          evidence_ref: 'gate-book',
        } as never,
        SCOPE,
      ).catch((e: unknown) => e)) as {
        getStatus(): number;
        getResponse(): unknown;
      };
      expect(err.getStatus()).toBe(422);
      expect(err.getResponse()).toMatchObject({
        code: 'RECIPIENT_NOT_AUTHORIZED',
      });
    }
    expect(w.db.boarding_handovers.rows).toHaveLength(0);
    expect(w.db.audit_logs.rows).toHaveLength(0);
  });
});
