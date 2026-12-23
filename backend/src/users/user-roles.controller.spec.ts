import { Test, TestingModule } from '@nestjs/testing';
import { UserRolesController } from './user-roles.controller';
import { UsersRolesAdminService } from './users-roles-admin.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';

describe('UserRolesController', () => {
  let controller: UserRolesController;

  const mockService = {
    assignRole: jest.fn(),
    listRoles: jest.fn(),
    setRoles: jest.fn(),
    updateUserAccount: jest.fn(),
    listAssignableRoles: jest.fn(),
  };

  const caller = { sub: 'admin-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserRolesController],
      providers: [{ provide: UsersRolesAdminService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RecentReauthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UserRolesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('POST passes the caller tenant + actor sub (not the body) to the service', () => {
    controller.assignRole(caller, {
      user_id: 'u1',
      role: 'teacher',
      tenant_id: 'EVIL-other-tenant',
    });
    // R20-05: the actor's sub is threaded so the service can enforce the role
    // ceiling against the caller's own roles.
    expect(mockService.assignRole).toHaveBeenCalledWith(
      'u1',
      'teacher',
      'tenant-1',
      'admin-1',
      undefined,
    );
  });

  it('GET /all delegates to listAssignableRoles', () => {
    const roles = [{ role: 'admin' }, { role: 'teacher' }];
    mockService.listAssignableRoles.mockReturnValue(roles);
    expect(controller.listAssignableRoles()).toEqual(roles);
    expect(mockService.listAssignableRoles).toHaveBeenCalled();
  });

  it('GET lists roles scoped to the caller tenant', () => {
    controller.listRoles(caller, 'u1');
    expect(mockService.listRoles).toHaveBeenCalledWith(
      'u1',
      'tenant-1',
      'admin-1',
    );
  });

  it('PUT replaces roles scoped to the caller tenant + actor sub', () => {
    controller.setRoles(caller, 'u1', {
      roles: ['teacher', 'hod'],
      expected_roles: ['teacher'],
    });
    expect(mockService.setRoles).toHaveBeenCalledWith(
      'u1',
      ['teacher', 'hod'],
      'tenant-1',
      'admin-1',
      undefined,
      ['teacher'],
    );
  });

  it('PUT /:id/account delegates one atomic profile and role update', () => {
    controller.updateAccount(caller, 'u1', {
      full_name: 'Tagged User',
      email: 'tagged@example.test',
      phone: '+254700000001',
      roles: ['teacher'],
      expected_roles: ['hod'],
    });
    expect(mockService.updateUserAccount).toHaveBeenCalledWith(
      'u1',
      ['teacher'],
      {
        full_name: 'Tagged User',
        email: 'tagged@example.test',
        phone: '+254700000001',
      },
      'tenant-1',
      'admin-1',
      undefined,
      ['hod'],
    );
  });

  it('PUTs forward the selected destination organization', () => {
    controller.setRoles(caller, 'u1', {
      roles: ['teacher'],
      expected_roles: ['hod'],
      organization_id: 'school-b',
    });
    controller.updateAccount(caller, 'u1', {
      full_name: 'School B User',
      roles: ['teacher'],
      expected_roles: ['admin'],
      organization_id: 'school-b',
    });

    expect(mockService.setRoles).toHaveBeenCalledWith(
      'u1',
      ['teacher'],
      'tenant-1',
      'admin-1',
      'school-b',
      ['hod'],
    );
    expect(mockService.updateUserAccount).toHaveBeenCalledWith(
      'u1',
      ['teacher'],
      { full_name: 'School B User', email: undefined, phone: undefined },
      'tenant-1',
      'admin-1',
      'school-b',
      ['admin'],
    );
  });
});
