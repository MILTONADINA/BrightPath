import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BoardingWardenController } from './boarding-warden.controller';
import { BoardingWardenService } from './boarding-warden.service';
import { BoardingWardenAllocationsService } from './boarding-warden-allocations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('BoardingWardenController', () => {
  let controller: BoardingWardenController;
  const service = {
    getStats: jest.fn().mockResolvedValue({}),
    listHouses: jest.fn().mockResolvedValue([]),
    listAttendance: jest.fn().mockResolvedValue([]),
    markAttendance: jest.fn().mockResolvedValue({ id: 'a1' }),
  };
  const allocations = {
    listPending: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: 'al1' }),
    transition: jest.fn().mockResolvedValue({ id: 'al1', status: 'active' }),
  };
  const req = { user: { tenant_id: 'tenant-1' } } as never;

  beforeEach(async () => {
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
    jest.clearAllMocks();
  });

  it.each([
    ['getStats', BoardingWardenController.prototype.getStats],
    ['listHouses', BoardingWardenController.prototype.listHouses],
    ['listAttendance', BoardingWardenController.prototype.listAttendance],
    ['markAttendance', BoardingWardenController.prototype.markAttendance],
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

  it('getStats uses the JWT tenant', async () => {
    await controller.getStats(req);
    expect(service.getStats).toHaveBeenCalledWith('tenant-1');
  });

  it('getStats falls back to empty tenant when the JWT carries none', async () => {
    await controller.getStats({ user: {} } as never);
    expect(service.getStats).toHaveBeenCalledWith('');
  });

  it('listHouses uses the JWT tenant', async () => {
    await controller.listHouses(req);
    expect(service.listHouses).toHaveBeenCalledWith('tenant-1');
  });

  it('listAttendance forwards the pipe-resolved limit (default 20)', async () => {
    // DefaultValuePipe(20)+ParseIntPipe coerce/default the query param at the
    // HTTP boundary; a direct unit call receives the already-resolved number and
    // the handler forwards it verbatim (20 mirrors the absent-param default).
    await controller.listAttendance(req, 15);
    expect(service.listAttendance).toHaveBeenCalledWith('tenant-1', 15);
    await controller.listAttendance(req, 20);
    expect(service.listAttendance).toHaveBeenLastCalledWith('tenant-1', 20);
  });

  it('markAttendance forwards the dto with the JWT tenant', async () => {
    const dto = { student_id: 's1', status: 'present' } as never;
    await controller.markAttendance(dto, req);
    expect(service.markAttendance).toHaveBeenCalledWith('tenant-1', dto);
  });

  it('listAllocations uses the JWT tenant', async () => {
    await controller.listAllocations(req);
    expect(allocations.listPending).toHaveBeenCalledWith('tenant-1', {
      limit: undefined,
      after: undefined,
    });
  });

  it('createAllocation forwards the dto with the JWT tenant', async () => {
    const dto = { studentId: 's1', boardingHouseId: 'bh1' } as never;
    await controller.createAllocation(dto, req);
    expect(allocations.create).toHaveBeenCalledWith('tenant-1', dto);
  });

  it('createAllocation rejects when the JWT carries no tenant', async () => {
    const dto = { studentId: 's1', boardingHouseId: 'bh1' } as never;
    expect(() =>
      controller.createAllocation(dto, { user: {} } as never),
    ).toThrow(BadRequestException);
    expect(allocations.create).not.toHaveBeenCalled();
  });

  it('transitionAllocation forwards id, tenant and target status', async () => {
    const dto = { status: 'active' } as never;
    await controller.transitionAllocation('al1', dto, req);
    expect(allocations.transition).toHaveBeenCalledWith(
      'al1',
      'tenant-1',
      'active',
    );
  });

  it('transitionAllocation rejects when the JWT carries no tenant', async () => {
    const dto = { status: 'rejected' } as never;
    expect(() =>
      controller.transitionAllocation('al1', dto, { user: {} } as never),
    ).toThrow(BadRequestException);
    expect(allocations.transition).not.toHaveBeenCalled();
  });
});
