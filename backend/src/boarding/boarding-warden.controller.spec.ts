import { Test, TestingModule } from '@nestjs/testing';
import { BoardingWardenController } from './boarding-warden.controller';
import { BoardingWardenService } from './boarding-warden.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BoardingWardenController', () => {
  let controller: BoardingWardenController;
  const service = {
    getStats: jest.fn().mockResolvedValue({}),
    listHouses: jest.fn().mockResolvedValue([]),
    listAttendance: jest.fn().mockResolvedValue([]),
    markAttendance: jest.fn().mockResolvedValue({ id: 'a1' }),
  };
  const req = { user: { tenant_id: 'tenant-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingWardenController],
      providers: [{ provide: BoardingWardenService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingWardenController);
    jest.clearAllMocks();
  });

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

  it('listAttendance forwards numeric limit (and the undefined-limit branch)', async () => {
    await controller.listAttendance(req, '15');
    expect(service.listAttendance).toHaveBeenCalledWith('tenant-1', 15);
    await controller.listAttendance(req);
    expect(service.listAttendance).toHaveBeenLastCalledWith(
      'tenant-1',
      undefined,
    );
  });

  it('markAttendance forwards the dto with the JWT tenant', async () => {
    const dto = { student_id: 's1', status: 'present' } as never;
    await controller.markAttendance(dto, req);
    expect(service.markAttendance).toHaveBeenCalledWith('tenant-1', dto);
  });
});
