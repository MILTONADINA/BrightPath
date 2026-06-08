import { Test, TestingModule } from '@nestjs/testing';
import { StaffByUserController } from './staff-by-user.controller';
import { StaffByUserService } from './staff-by-user.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StaffByUserController', () => {
  let controller: StaffByUserController;

  const staffByUser = { findByUserId: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffByUserController],
      providers: [{ provide: StaffByUserService, useValue: staffByUser }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(StaffByUserController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates with userId and the caller tenant', async () => {
    staffByUser.findByUserId.mockResolvedValue({ id: 'staff-1' });
    const req = { user: { sub: 'caller', tenant_id: 't-1' } } as any;
    expect(await controller.findByUserId('u-1', req)).toEqual({
      id: 'staff-1',
    });
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-1', 't-1');
  });

  it('defaults tenant to empty string when missing on the request', async () => {
    staffByUser.findByUserId.mockResolvedValue(null);
    const req = { user: { sub: 'caller' } } as any;
    expect(await controller.findByUserId('u-1', req)).toBeNull();
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-1', '');
  });
});
