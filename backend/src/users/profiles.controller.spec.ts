import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ProfilesController } from './profiles.controller';
import { UsersService } from './users.service';
import { UsersNotificationPreferencesController } from './users-notification-preferences.controller';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ProfilesController', () => {
  let controller: ProfilesController;
  const mockUsers = { update: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProfilesController],
      providers: [{ provide: UsersService, useValue: mockUsers }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ProfilesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('400s when the caller has no tenant', () => {
    expect(() =>
      controller.update({ sub: 'a', tenant_id: undefined }, 'p1', {
        full_name: 'X',
      }),
    ).toThrow(BadRequestException);
  });

  it('strips body tenant_id and uses the JWT tenant', () => {
    controller.update({ sub: 'a', tenant_id: 'tenant-1' }, 'p1', {
      full_name: 'X',
      tenant_id: 'EVIL',
    });
    expect(mockUsers.update).toHaveBeenCalledWith(
      'tenant-1',
      'p1',
      { full_name: 'X' },
      undefined,
    );
  });

  it('threads the route-authorizing school scope to the profile write', () => {
    const scope = { tenantWide: false, organizationIds: ['school-a'] };
    controller.update(
      { sub: 'a', tenant_id: 'tenant-1' },
      'p1',
      { full_name: 'X' },
      { organizationScope: scope } as any,
    );
    expect(mockUsers.update).toHaveBeenCalledWith(
      'tenant-1',
      'p1',
      { full_name: 'X' },
      scope,
    );
  });
});

describe('UsersNotificationPreferencesController', () => {
  let controller: UsersNotificationPreferencesController;
  const mockService = { upsert: jest.fn(), getForUser: jest.fn() };
  const caller = { sub: 'me-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersNotificationPreferencesController],
      providers: [
        {
          provide: UsersNotificationPreferencesService,
          useValue: mockService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UsersNotificationPreferencesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getMine reads the caller own preferences (never a path id)', async () => {
    mockService.getForUser.mockResolvedValue({ email_enabled: true });
    const result = await controller.getMine(caller);
    expect(mockService.getForUser).toHaveBeenCalledWith('me-1', 'tenant-1');
    expect(result).toEqual({ email_enabled: true });
  });

  it('upsertSelf targets the caller sub', () => {
    controller.upsertSelf(caller, { email_enabled: true });
    expect(mockService.upsert).toHaveBeenCalledWith(
      'me-1',
      { email_enabled: true },
      'tenant-1',
    );
  });

  it('upsertForUser ignores the :userId param and uses the caller sub', () => {
    controller.upsertForUser(caller, 'SOMEONE-ELSE', { sms_enabled: true });
    expect(mockService.upsert).toHaveBeenCalledWith(
      'me-1',
      { sms_enabled: true },
      'tenant-1',
    );
  });
});
