import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StaffByUserController } from './staff-by-user.controller';
import { StaffByUserService } from './staff-by-user.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { APP_ROLES } from '../auth/app-roles';

describe('StaffByUserController', () => {
  let controller: StaffByUserController;

  const staffByUser = { findByUserId: jest.fn(), listTeachers: jest.fn() };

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

  it('delegates a SELF lookup with userId and the caller tenant', async () => {
    staffByUser.findByUserId.mockResolvedValue({ id: 'staff-1' });
    // userId === user.sub → self lookup, allowed for any role.
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as any;
    expect(await controller.findByUserId('u-1', req)).toEqual({
      id: 'staff-1',
    });
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-1', 't-1');
  });

  it('refuses with a 403 when tenant is missing on a self lookup', async () => {
    staffByUser.findByUserId.mockResolvedValue(null);
    const req = { user: { sub: 'u-1' } } as any;
    await expect(
      Promise.resolve().then(() => controller.findByUserId('u-1', req)),
    ).rejects.toThrow(ForbiddenException);
    expect(staffByUser.findByUserId).not.toHaveBeenCalled();
  });

  it('allows a privileged (ADMIN) role to resolve ANOTHER user', async () => {
    staffByUser.findByUserId.mockResolvedValue({ id: 'staff-2' });
    const req = {
      user: { sub: 'caller', tenant_id: 't-1' },
      userRoles: [APP_ROLES.ADMIN],
    } as any;
    expect(await controller.findByUserId('u-2', req)).toEqual({
      id: 'staff-2',
    });
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-2', 't-1');
  });

  it('IDOR: a plain TEACHER cannot resolve ANOTHER user’s staff record', async () => {
    const req = {
      user: { sub: 'caller', tenant_id: 't-1' },
      userRoles: [APP_ROLES.TEACHER],
    } as any;
    expect(() => controller.findByUserId('u-2', req)).toThrow(
      ForbiddenException,
    );
    expect(staffByUser.findByUserId).not.toHaveBeenCalled();
  });

  it('IDOR: a HOD with no privileged role cannot resolve another user', async () => {
    const req = {
      user: { sub: 'caller', tenant_id: 't-1' },
      userRoles: [APP_ROLES.HOD],
    } as any;
    expect(() => controller.findByUserId('u-2', req)).toThrow(
      ForbiddenException,
    );
    expect(staffByUser.findByUserId).not.toHaveBeenCalled();
  });

  it('listTeachers delegates with the caller tenant from the JWT', async () => {
    staffByUser.listTeachers.mockResolvedValue([
      { id: 'u-9', full_name: 'Ada' },
    ]);
    const req = { user: { sub: 'caller', tenant_id: 't-1' } } as any;
    expect(await controller.listTeachers(req)).toEqual([
      { id: 'u-9', full_name: 'Ada' },
    ]);
    expect(staffByUser.listTeachers).toHaveBeenCalledWith('t-1');
  });

  it('listTeachers refuses with a 403 when tenant is missing', async () => {
    staffByUser.listTeachers.mockResolvedValue([]);
    const req = { user: { sub: 'caller' } } as any;
    await expect(
      Promise.resolve().then(() => controller.listTeachers(req)),
    ).rejects.toThrow(ForbiddenException);
    expect(staffByUser.listTeachers).not.toHaveBeenCalled();
  });
});
