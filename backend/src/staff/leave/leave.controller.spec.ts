import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { randomUUID } from 'node:crypto';
import { LeaveController } from './leave.controller';
import { LeaveService } from './leave.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { StaffHodController } from '../staff-hod.controller';
import * as D from '../dto/work-and-leave.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  O1,
  S1,
  S2,
  T,
  U1,
  U2,
  actor as principal,
  createWorld,
  routesOf,
  validates,
} from '../../../test/support/work-and-leave-memory-db';

/**
 * LeaveController is a thin router: every handler receives the verified
 * principal (@Wl) and delegates to LeaveService, which owns admission, the
 * self-service stamping (R6-22), scope and the pipelines.
 */
describe('LeaveController', () => {
  let controller: LeaveController;

  const actor: D.WlActor = { tenantId: 't1', userId: 'u1' };
  const svc = {
    createRequest: jest.fn(),
    findAll: jest.fn(),
    findByStaff: jest.fn(),
    decide: jest.fn(),
    approve: jest.fn(),
    reject: jest.fn(),
    cancel: jest.fn(),
    getBalance: jest.fn(),
    readEvidence: jest.fn(),
    publishPolicy: jest.fn(),
    postEntry: jest.fn(),
    recordEmergency: jest.fn(),
    reconcileEmergency: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaveController],
      providers: [{ provide: LeaveService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LeaveController>(LeaveController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('delegation', () => {
    it('createRequest hands the body and the principal to the service (stamping lives there, R6-22)', async () => {
      const dto = { leave_type: 'annual' } as CreateLeaveRequestDto;
      svc.createRequest.mockResolvedValue({ id: 'lr-1' });

      await expect(controller.createRequest(dto, actor)).resolves.toEqual({
        id: 'lr-1',
      });
      expect(svc.createRequest).toHaveBeenCalledWith(dto, actor);
    });

    it('findAll and findByStaff forward the keyset query', async () => {
      const query = { limit: 10 } as LeaveRequestQueryDto;
      svc.findAll.mockResolvedValue({ data: [] });
      svc.findByStaff.mockResolvedValue({ data: [] });

      await controller.findAll(query, actor);
      await controller.findByStaff('s1', query, actor);

      expect(svc.findAll).toHaveBeenCalledWith(actor, query);
      expect(svc.findByStaff).toHaveBeenCalledWith(actor, 's1', query);
    });

    it('decide forwards the one decision body', async () => {
      const dto = {
        expected_version: 1,
        decision: 'APPROVED',
        intent_id: randomUUID(),
      } as D.LeaveDecisionDto;

      await controller.decide('lr-1', dto, actor);

      expect(svc.decide).toHaveBeenCalledWith(actor, 'lr-1', dto);
    });

    it('the deprecated approve/reject/deny aliases use the same pipeline', async () => {
      await controller.approve('lr-1', { intent_id: 'i' }, actor);
      await controller.reject(
        'lr-1',
        { reason: 'Short staffed', intent_id: 'i' },
        actor,
      );
      await controller.deny(
        'lr-1',
        { reason: 'Policy', intent_id: 'i' },
        actor,
      );
      await controller.deny('lr-1', { intent_id: 'i' }, actor);

      expect(svc.approve).toHaveBeenCalledWith(actor, 'lr-1', 'i');
      expect(svc.reject).toHaveBeenNthCalledWith(
        1,
        actor,
        'lr-1',
        'Short staffed',
        'i',
      );
      expect(svc.reject).toHaveBeenNthCalledWith(
        2,
        actor,
        'lr-1',
        'Policy',
        'i',
      );
      // one-click deny with an intent keeps its default reason
      expect(svc.reject).toHaveBeenNthCalledWith(
        3,
        actor,
        'lr-1',
        'Denied by approver',
        'i',
      );
    });

    it('cancel, balance and evidence pass the principal, never a raw body id', async () => {
      await controller.cancel('lr-1', {}, actor);
      await controller.cancel('lr-1', { intent_id: 'i-1' }, actor);
      await controller.getBalance('s1', actor);
      await controller.evidence('lr-1', actor);

      expect(svc.cancel).toHaveBeenNthCalledWith(1, actor, 'lr-1', undefined);
      expect(svc.cancel).toHaveBeenNthCalledWith(2, actor, 'lr-1', 'i-1');
      expect(svc.getBalance).toHaveBeenCalledWith(actor, 's1');
      expect(svc.readEvidence).toHaveBeenCalledWith(actor, 'lr-1');
    });

    it('policy, ledger entry and the outage procedure are delegated unchanged', async () => {
      const policy = { organization_id: 'o1' } as D.LeavePolicyDto;
      const entry = { leave_type: 'annual' } as D.LedgerEntryDto;
      const emergency = { staff_id: 's1' } as D.EmergencyRecordDto;

      await controller.policy(policy, actor);
      await controller.entry('s1', entry, actor);
      await controller.emergency(emergency, actor);
      await controller.reconcile('rec-1', { intent_id: 'i' }, actor);

      expect(svc.publishPolicy).toHaveBeenCalledWith(actor, policy);
      expect(svc.postEntry).toHaveBeenCalledWith(actor, 's1', entry);
      expect(svc.recordEmergency).toHaveBeenCalledWith(actor, emergency);
      expect(svc.reconcileEmergency).toHaveBeenCalledWith(actor, 'rec-1', 'i');
    });
  });

  describe('route table', () => {
    it('registers exactly the leave operations, with the coarse role gate per route', () => {
      const table = routesOf(LeaveController).map((r) => [
        r.handler,
        `${r.verb} ${r.path}`,
        r.selfService ? 'SELF' : r.roles?.length,
      ]);

      expect(table).toEqual([
        ['createRequest', 'POST requests', 'SELF'],
        ['findAll', 'GET requests', D.MANAGER_ROLES.length],
        ['findByStaff', 'GET requests/staff/:staffId', 'SELF'],
        ['decide', 'POST requests/:id/decisions', D.MANAGER_ROLES.length],
        ['approve', 'POST requests/:id/approve', D.MANAGER_ROLES.length],
        ['reject', 'POST requests/:id/reject', D.MANAGER_ROLES.length],
        ['deny', 'POST requests/:id/deny', D.MANAGER_ROLES.length],
        ['cancel', 'POST requests/:id/cancel', 'SELF'],
        ['getBalance', 'GET balance/:staffId', 'SELF'],
        ['evidence', 'GET requests/:id/evidence', 'SELF'],
        ['policy', 'POST policies', D.HR_ROLES.length],
        ['entry', 'POST balance/:staffId/entries', D.HR_ROLES.length],
        ['emergency', 'POST emergency-records', D.HR_ROLES.length],
        [
          'reconcile',
          'POST emergency-records/:id/reconcile',
          D.HR_ROLES.length,
        ],
      ]);
    });
  });
});

describe('graph-work-and-leave D3 contract', () => {
  const uuid = () => randomUUID();
  const create = {
    leave_type: 'annual',
    start_date: '2026-06-01',
    end_date: '2026-06-03',
    total_days: 3,
    reason: 'Trip',
    intent_id: randomUUID(),
  };

  it('BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality', async () => {
    const routes = routesOf(LeaveController);

    // One decision operation; reject and deny are merged into it and the old
    // routes survive only as deprecated aliases until the contract step.
    const decide = routes.find((r) => r.handler === 'decide');
    expect(decide).toMatchObject({
      verb: 'POST',
      path: 'requests/:id/decisions',
      roles: D.MANAGER_ROLES,
    });
    expect(
      routes
        .filter((r) => r.deprecated)
        .map((r) => r.path)
        .sort(),
    ).toEqual([
      'requests/:id/approve',
      'requests/:id/deny',
      'requests/:id/reject',
    ]);

    // Compare-and-swap and durable idempotency are mandatory in the body, so a
    // race has exactly one winner and a retry replays the winner.
    await expect(
      validates(D.LeaveDecisionDto, { decision: 'APPROVED' }),
    ).rejects.toBeDefined();
    await expect(
      validates(D.LeaveDecisionDto, {
        decision: 'PARTIAL',
        expected_version: 1,
        approved_days: '2.00',
        reason: 'Cover',
        intent_id: uuid(),
      }),
    ).resolves.toMatchObject({ approved_days: '2.00' });

    // Days are exact decimals: a floating number is refused.
    await expect(
      validates(D.LeaveDecisionDto, {
        decision: 'PARTIAL',
        expected_version: 1,
        approved_days: 1.5,
        intent_id: uuid(),
      }),
    ).rejects.toBeDefined();

    // Confidentiality: evidence is a category plus a typed reference, never a
    // URL. The legacy wire field was `attachment_url` (stored in the
    // supporting_document_url column), so BOTH names, and the default-entitlement
    // knob, are refused as unknown fields.
    await expect(
      validates(CreateLeaveRequestDto, {
        ...create,
        evidence: { category: 'BEREAVEMENT', reference: 'PAPER-044' },
      }),
    ).resolves.toMatchObject({ evidence: { reference: 'PAPER-044' } });
    await expect(
      validates(CreateLeaveRequestDto, {
        ...create,
        evidence: {
          category: 'HEALTH',
          reference: 'https://files.example/cert.pdf',
        },
      }),
    ).rejects.toBeDefined();
    for (const field of [
      'attachment_url',
      'supporting_document_url',
      'leave_days_default',
    ]) {
      await expect(
        validates(CreateLeaveRequestDto, { ...create, [field]: 'x' }),
      ).rejects.toBeDefined();
    }

    // The queue is keyset-paged with a hard cap of 100 rows per page.
    await expect(
      validates(LeaveRequestQueryDto, { limit: '100' }),
    ).resolves.toMatchObject({ limit: 100 });
    await expect(
      validates(LeaveRequestQueryDto, { limit: '101' }),
    ).rejects.toBeDefined();
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet', async () => {
    const routes = routesOf(StaffHodController).filter((r) =>
      r.path.startsWith('timesheets'),
    );

    // Preparing a timesheet only drafts; approving or correcting is a separate
    // manager operation, each answered with a NEW version.
    expect(routes.map((r) => `${r.verb} ${r.path}`)).toEqual([
      'POST timesheets',
      'GET timesheets/:id',
      'POST timesheets/:id/approve',
      'POST timesheets/:id/corrections',
    ]);
    for (const r of routes.filter((x) => x.verb === 'POST')) {
      expect(r.roles).toEqual(D.MANAGER_ROLES);
    }

    // Approval is compare-and-swap on the reviewed version and carries an
    // explicit review of disputes and leave overlap; the approver comes from
    // the token, so a body cannot name one (or supply approved minutes).
    await expect(
      validates(D.TimesheetDecisionDto, { intent_id: uuid() }),
    ).rejects.toBeDefined();
    const ok = await validates(D.TimesheetDecisionDto, {
      expected_version: 1,
      review: { disputed_entries: true, leave_overlap: true },
      intent_id: uuid(),
    });
    expect(ok).toMatchObject({ expected_version: 1 });
    for (const forged of [
      { approved_by: uuid() },
      { state: 'APPROVED' },
      { entries: [{ date: '2026-03-09', approved_minutes: 480 }] },
    ]) {
      await expect(
        validates(D.TimesheetDecisionDto, {
          expected_version: 1,
          intent_id: uuid(),
          ...forged,
        }),
      ).rejects.toBeDefined();
    }
  });
});

/** r124 controller authorization checks now execute at @Wl and the facade. */
describe('r124 LeaveController authorization regressions', () => {
  const factoryOf = (handler: string) => {
    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      LeaveController,
      handler,
    ) as Record<string, { factory?: (data: unknown, ctx: unknown) => unknown }>;
    const entry = Object.values(args).find(
      (arg) => typeof arg.factory === 'function',
    );
    if (!entry?.factory)
      throw new Error(`Missing principal decorator: ${handler}`);
    return entry.factory;
  };
  const context = (user: object | undefined) => ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  });

  it.each(routesOf(LeaveController).map((route) => route.handler))(
    '%s rejects absent, tenant-less, subject-less and falsy principals before domain work',
    (handler) => {
      const factory = factoryOf(handler);
      for (const user of [
        undefined,
        {},
        { sub: U1 },
        { tenant_id: T },
        { sub: '', tenant_id: T },
        { sub: U1, tenant_id: '' },
      ]) {
        expect(() => factory(undefined, context(user))).toThrow(
          ForbiddenException,
        );
      }
      expect(
        factory(undefined, context({ sub: U1, tenant_id: T, staff_id: S2 })),
      ).toEqual({ userId: U1, tenantId: T });
    },
  );

  it('R6-22 resolves the caller staff PK in-tenant and overwrites any body authority before forwarding', async () => {
    const w = createWorld();
    const resolve = jest.spyOn(w.selfStaff, 'resolveSelfStaffId');
    const create = jest
      .spyOn(w.requests, 'createRequest')
      .mockResolvedValue({ id: 'lr-1' });
    const dto = {
      staff_id: S2,
      tenant_id: 'attacker-tenant',
    } as CreateLeaveRequestDto;
    await w.leave.createRequest(dto, principal(U1));
    expect(resolve).toHaveBeenCalledWith(U1, T);
    expect(dto.tenant_id).toBe(T);
    expect(dto.staff_id).toBe(S1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ tenant_id: T, staff_id: S1 }),
      U1,
    );
  });

  it('R6-22 propagates missing caller staff and never creates a request', async () => {
    const w = createWorld();
    const create = jest.spyOn(w.requests, 'createRequest');
    await expect(
      w.leave.createRequest({} as CreateLeaveRequestDto, principal(ADMIN)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();
    expect(w.rows('staff_leave_requests')).toEqual([]);
  });

  it.each([
    ['manager', HOD, S2],
    ['teacher self', U1, S1],
  ])(
    'allows %s requests and balance only after object authorization passes',
    async (_name, userId, staffId) => {
      const w = createWorld();
      const authorization = jest.spyOn(w.selfStaff, 'assertManagerOrSelf');
      const requests = jest.spyOn(w.requests, 'findByStaff');
      const balance = jest.spyOn(w.balance, 'getBalance');
      const who = principal(userId);
      await w.leave.findByStaff(staffId, {}, who);
      await w.leave.getBalance(staffId, who);
      expect(authorization).toHaveBeenCalledWith(who, staffId);
      expect(requests).toHaveBeenCalledWith(staffId, T, O1, {}, userId);
      expect(balance).toHaveBeenCalledWith(staffId, T, O1);
    },
  );

  it.each([
    ['teacher peer', U2],
    ['another school manager', ADMIN_X],
  ])(
    'refuses %s requests and balance before the domain reader runs',
    async (_name, userId) => {
      const w = createWorld();
      const requests = jest.spyOn(w.requests, 'findByStaff');
      const balance = jest.spyOn(w.balance, 'getBalance');
      await expect(
        w.leave.findByStaff(S1, {}, principal(userId)),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        w.leave.getBalance(S1, principal(userId)),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(requests).not.toHaveBeenCalled();
      expect(balance).not.toHaveBeenCalled();
    },
  );

  it('R39-01 cancellation resolves JWT subject to the staff PK and never uses the subject as ownership', async () => {
    const w = createWorld();
    const lookup = jest.spyOn(w.selfStaff, 'findSelfStaffId');
    const id = randomUUID();
    w.rows('staff_leave_requests').push({
      id,
      tenant_id: T,
      organization_id: null,
      staff_id: S1,
      leave_type: 'annual',
      start_date: new Date('2026-06-01'),
      end_date: new Date('2026-06-01'),
      total_days: 1,
      status: 'pending',
      version: 1,
      created_at: new Date(),
    });
    const result = await w.leave.cancel(id, {}, principal(U1));
    expect(lookup).toHaveBeenCalledWith(U1, T);
    expect(result).toMatchObject({ id, staff_id: S1, status: 'cancelled' });
    expect(result.staff_id).not.toBe(U1);
    expect(w.rows('staff_leave_requests')[0]).toMatchObject({
      id,
      staff_id: S1,
      status: 'cancelled',
    });
  });

  it('R39-01 a caller with neither ownership nor school authority cannot cancel and never writes', async () => {
    const w = createWorld();
    const id = randomUUID();
    w.rows('staff_leave_requests').push({
      id,
      tenant_id: T,
      organization_id: null,
      staff_id: S1,
      leave_type: 'annual',
      start_date: new Date('2026-06-01'),
      end_date: new Date('2026-06-01'),
      total_days: 1,
      status: 'pending',
      version: 1,
      created_at: new Date(),
    });
    await expect(
      w.leave.cancel(id, {}, principal(randomUUID())),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.rows('staff_leave_requests')[0].status).toBe('pending');
    expect(w.db.writes).toEqual([]);
  });
});
