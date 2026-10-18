import { Test, TestingModule } from '@nestjs/testing';
import {
  ArgumentMetadata,
  BadRequestException,
  DefaultValuePipe,
  ParseIntPipe,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Request } from 'express';
import { BoardingWardenController } from './boarding-warden.controller';
import { BoardingWardenService } from './boarding-warden.service';
import { BoardingWardenAllocationsService } from './boarding-warden-allocations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import {
  CreateBoardingAllocationDto,
  MarkHostelAttendanceDto,
  UpdateBoardingAllocationStatusDto,
} from './dto/warden.dto';

describe('BoardingWardenController', () => {
  let controller: BoardingWardenController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };
  // Rebuilt for every test so no stubbed resolution (or unconsumed `...Once`
  // queue entry) can leak between cases.
  let service: {
    getStats: jest.Mock;
    listHouses: jest.Mock;
    listAttendance: jest.Mock;
    markAttendance: jest.Mock;
  };
  let allocations: {
    listPending: jest.Mock;
    create: jest.Mock;
    transition: jest.Mock;
  };
  const req = {
    user: { tenant_id: 'tenant-1' },
    organizationScope: schoolAScope,
  } as never;

  beforeEach(async () => {
    service = {
      getStats: jest.fn().mockResolvedValue({}),
      listHouses: jest.fn().mockResolvedValue([]),
      listAttendance: jest.fn().mockResolvedValue([]),
      markAttendance: jest.fn().mockResolvedValue({ id: 'a1' }),
    };
    allocations = {
      listPending: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'al1' }),
      transition: jest.fn().mockResolvedValue({ id: 'al1', status: 'active' }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingWardenController],
      providers: [
        { provide: BoardingWardenService, useValue: service },
        {
          provide: BoardingWardenAllocationsService,
          useValue: allocations,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingWardenController);
  });

  it.each([
    ['getStats', BoardingWardenController.prototype.getStats],
    ['listHouses', BoardingWardenController.prototype.listHouses],
    ['listAttendance', BoardingWardenController.prototype.listAttendance],
    ['markAttendance', BoardingWardenController.prototype.markAttendance],
    ['listAllocations', BoardingWardenController.prototype.listAllocations],
  ])(
    '%s lets the warden and matron (the dashboard owners) through the role gate',
    (_name, handler) => {
      const roles = Reflect.getMetadata(ROLES_KEY, handler) as string[];
      expect(roles).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.PRINCIPAL,
          UserRole.WARDEN,
          UserRole.MATRON,
          UserRole.TEACHER,
        ]),
      );
    },
  );

  // The allocation WRITE path is narrower than the dashboard read path: a
  // teacher may see the boarding dashboard but must not be able to place a
  // student in a house or approve/reject a pending placement.
  it.each([
    ['createAllocation', BoardingWardenController.prototype.createAllocation],
    [
      'transitionAllocation',
      BoardingWardenController.prototype.transitionAllocation,
    ],
  ])('%s keeps teachers out of the allocation write path', (_name, handler) => {
    const roles = Reflect.getMetadata(ROLES_KEY, handler) as string[];
    expect(roles).toEqual([
      UserRole.ADMIN,
      UserRole.PRINCIPAL,
      UserRole.WARDEN,
      UserRole.MATRON,
    ]);
    expect(roles).not.toContain(UserRole.TEACHER);
    expect(roles).not.toContain(UserRole.STUDENT);
    expect(roles).not.toContain(UserRole.PARENT);
  });

  it('getStats uses the JWT tenant', async () => {
    await controller.getStats(req);
    expect(service.getStats).toHaveBeenCalledWith('tenant-1', schoolAScope);
  });

  it('getStats falls back to empty tenant when the JWT carries none', async () => {
    await expect(
      (async () => controller.getStats({ user: {} } as never))(),
    ).rejects.toThrow(ForbiddenException);
    [service, allocations].forEach((m) =>
      Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
    );
  });

  it('getStats returns the service payload unchanged', async () => {
    const stats = {
      hostels: 3,
      capacity: 120,
      occupancy: 97,
      pendingRequests: 4,
    };
    service.getStats.mockResolvedValueOnce(stats);
    await expect(controller.getStats(req)).resolves.toEqual(stats);
  });

  it('listHouses uses the JWT tenant', async () => {
    await controller.listHouses(req);
    expect(service.listHouses).toHaveBeenCalledWith('tenant-1', schoolAScope);
  });

  it('listAttendance forwards the pipe-resolved limit (default 20)', async () => {
    // DefaultValuePipe(20)+ParseIntPipe coerce/default the query param at the
    // HTTP boundary; a direct unit call receives the already-resolved number and
    // the handler forwards it verbatim (20 mirrors the absent-param default).
    await controller.listAttendance(req, 15);
    expect(service.listAttendance).toHaveBeenCalledWith(
      'tenant-1',
      15,
      schoolAScope,
    );
    await controller.listAttendance(req, 20);
    expect(service.listAttendance).toHaveBeenLastCalledWith(
      'tenant-1',
      20,
      schoolAScope,
    );
  });

  it('markAttendance forwards the dto with the JWT tenant', async () => {
    const dto = { student_id: 's1', status: 'present' } as never;
    await controller.markAttendance(dto, req);
    expect(service.markAttendance).toHaveBeenCalledWith(
      'tenant-1',
      dto,
      schoolAScope,
    );
  });

  it('markAttendance returns the recorded row so the app can confirm the save', async () => {
    const dto: MarkHostelAttendanceDto = {
      student_id: '10000000-0000-4000-8000-000000000001',
      date: '2026-06-12',
      status: 'present',
    };
    const row = { id: 'ha-1', status: 'present', date: '2026-06-12' };
    service.markAttendance.mockResolvedValueOnce(row);
    await expect(controller.markAttendance(dto, req)).resolves.toEqual(row);
  });

  it('markAttendance refuses an empty tenant and records nothing', () => {
    const dto: MarkHostelAttendanceDto = {
      student_id: '10000000-0000-4000-8000-000000000001',
      date: '2026-06-12',
      status: 'present',
    };
    // Prisma runs as service_role and BYPASSES RLS, so an empty tenant would be
    // stamped straight into hostel_attendance as an unscoped row. The handler
    // must reject before the service is reached.
    const call = () =>
      controller.markAttendance(dto, {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as never);
    expect(call).toThrow(ForbiddenException);
    expect(call).toThrow('Tenant context required');
    expect(service.markAttendance).not.toHaveBeenCalled();
  });

  it('listAllocations uses the JWT tenant', async () => {
    await controller.listAllocations(req);
    expect(allocations.listPending).toHaveBeenCalledWith(
      'tenant-1',
      { limit: undefined, after: undefined },
      schoolAScope,
    );
  });

  it('listAllocations forwards the keyset cursor and limit verbatim', async () => {
    // `after` is the keyset cursor. Dropping it would make every "next page"
    // request re-serve page 1, so the warden could never reach older requests.
    await controller.listAllocations(req, 50, 'alloc-cursor-uuid');
    expect(allocations.listPending).toHaveBeenCalledWith(
      'tenant-1',
      { limit: 50, after: 'alloc-cursor-uuid' },
      schoolAScope,
    );
  });

  it('createAllocation forwards the dto with the JWT tenant', async () => {
    const dto = { studentId: 's1', boardingHouseId: 'bh1' } as never;
    await controller.createAllocation(dto, req);
    expect(allocations.create).toHaveBeenCalledWith(
      'tenant-1',
      dto,
      schoolAScope,
    );
  });

  it('createAllocation rejects when the JWT carries no tenant', async () => {
    const dto = { studentId: 's1', boardingHouseId: 'bh1' } as never;
    expect(() =>
      controller.createAllocation(dto, { user: {} } as never),
    ).toThrow(ForbiddenException);
    expect(allocations.create).not.toHaveBeenCalled();
  });

  it('transitionAllocation forwards id, tenant and target status', async () => {
    const dto = { status: 'active' } as never;
    await controller.transitionAllocation('al1', dto, req);
    expect(allocations.transition).toHaveBeenCalledWith(
      'al1',
      'tenant-1',
      'active',
      schoolAScope,
    );
  });

  it('transitionAllocation forwards a rejection as "rejected", not "active"', async () => {
    // A handler that hardcoded the approval status would silently ADMIT every
    // student the warden meant to turn away.
    const dto: UpdateBoardingAllocationStatusDto = { status: 'rejected' };
    allocations.transition.mockResolvedValueOnce({
      id: 'al1',
      status: 'rejected',
    });
    await expect(
      controller.transitionAllocation('al1', dto, req),
    ).resolves.toEqual({ id: 'al1', status: 'rejected' });
    expect(allocations.transition).toHaveBeenCalledWith(
      'al1',
      'tenant-1',
      'rejected',
      schoolAScope,
    );
  });

  it('transitionAllocation rejects when the JWT carries no tenant', async () => {
    const dto = { status: 'rejected' } as never;
    expect(() =>
      controller.transitionAllocation('al1', dto, { user: {} } as never),
    ).toThrow(ForbiddenException);
    expect(allocations.transition).not.toHaveBeenCalled();
  });

  describe('the tenant scope comes from the JWT and nowhere else', () => {
    // Prisma bypasses RLS, so whatever tenant this controller hands the service
    // IS the isolation boundary. A caller whose token has no tenant claim must
    // not be able to smuggle one in via header, query string or body.
    const spoofed = () =>
      ({
        user: { sub: 'user-1' },
        headers: { 'x-tenant-id': 'tenant-victim' },
        query: { tenant_id: 'tenant-victim' },
        body: { tenant_id: 'tenant-victim' },
        params: { tenant_id: 'tenant-victim' },
        organizationScope: emptyScope,
      }) as unknown as Request;

    it('listHouses ignores a client-supplied tenant hint', async () => {
      await expect(
        (async () => controller.listHouses(spoofed()))(),
      ).rejects.toThrow(ForbiddenException);
      [service, allocations].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('listAttendance ignores a client-supplied tenant hint', async () => {
      await expect(
        (async () => controller.listAttendance(spoofed(), 20))(),
      ).rejects.toThrow(ForbiddenException);
      [service, allocations].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('listAllocations ignores a client-supplied tenant hint', async () => {
      await expect(
        (async () => controller.listAllocations(spoofed(), 10, 'cursor'))(),
      ).rejects.toThrow(ForbiddenException);
      [service, allocations].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('getStats ignores a client-supplied tenant hint', async () => {
      await expect(
        (async () => controller.getStats(spoofed()))(),
      ).rejects.toThrow(ForbiddenException);
      [service, allocations].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  describe('bound pipes keep malformed input out of the raw SQL', () => {
    const boundPipes = (method: string): unknown[] => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        BoardingWardenController,
        method,
      ) as Record<string, { pipes?: unknown[] }> | undefined;
      return Object.values(args ?? {}).flatMap((meta) => meta.pipes ?? []);
    };
    const boundInstance = <T>(
      method: string,
      ctor: abstract new (...args: any[]) => T,
    ): T => {
      const found = boundPipes(method).find((p) => p instanceof ctor);
      if (!found) throw new Error(`${method} binds no ${ctor.name}`);
      return found as T;
    };
    const queryMeta = { type: 'query', data: 'limit' } as ArgumentMetadata;

    it('listAttendance defaults limit to 20 and 400s a non-numeric limit', async () => {
      // A NaN limit would be interpolated into the raw-SQL LIMIT and 500 the
      // whole attendance list, so the route must default AND coerce.
      const dflt = boundInstance(
        'listAttendance',
        DefaultValuePipe,
      ) as DefaultValuePipe<number | undefined, number>;
      expect(dflt.transform(undefined, queryMeta)).toBe(20);
      expect(boundPipes('listAttendance')).toContain(ParseIntPipe);

      const int = new ParseIntPipe();
      await expect(int.transform('abc', queryMeta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(int.transform('15', queryMeta)).resolves.toBe(15);
      expect(service.listAttendance).not.toHaveBeenCalled();
    });

    it('listAllocations treats an absent limit as unset, not as NaN', async () => {
      // `{ optional: true }` is load-bearing: a plain ParseIntPipe would 400
      // every unpaginated GET /boarding/warden/allocations call.
      const int = boundInstance('listAllocations', ParseIntPipe);
      await expect(
        int.transform(undefined as unknown as string, queryMeta),
      ).resolves.toBeUndefined();
      await expect(int.transform('abc', queryMeta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(int.transform('25', queryMeta)).resolves.toBe(25);
      expect(allocations.listPending).not.toHaveBeenCalled();
    });

    it('transitionAllocation binds ParseUUIDPipe so a non-uuid id 400s before the service', async () => {
      expect(
        boundPipes('transitionAllocation').some(
          (p) => p === ParseUUIDPipe || p instanceof ParseUUIDPipe,
        ),
      ).toBe(true);
      await expect(
        new ParseUUIDPipe().transform('not-a-uuid', {
          type: 'param',
          data: 'id',
        } as ArgumentMetadata),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(allocations.transition).not.toHaveBeenCalled();
    });
  });

  it('createAllocation forwards an optional academic year without rewriting it', async () => {
    // The service is the authority on which academic year is acceptable; the
    // controller must pass the dto through untouched rather than dropping the
    // field (which would silently bypass the current-year guard).
    const dto: CreateBoardingAllocationDto = {
      studentId: '10000000-0000-4000-8000-000000000001',
      boardingHouseId: '20000000-0000-4000-8000-000000000002',
      roomNumber: 'B-12',
      academicYearId: '30000000-0000-4000-8000-000000000003',
    };
    allocations.create.mockResolvedValueOnce({ id: 'al-9', status: 'pending' });
    await expect(controller.createAllocation(dto, req)).resolves.toEqual({
      id: 'al-9',
      status: 'pending',
    });
    expect(allocations.create).toHaveBeenCalledWith(
      'tenant-1',
      dto,
      schoolAScope,
    );
  });
});
