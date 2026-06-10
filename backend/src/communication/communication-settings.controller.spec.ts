import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationSettingsController } from './communication-settings.controller';
import { CommunicationSettingsService } from './communication-settings.service';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CommunicationSettingsController', () => {
  let controller: CommunicationSettingsController;
  let settings: jest.Mocked<CommunicationSettingsService>;
  let permissions: jest.Mocked<CommunicationRolePermissionsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    settings = {
      getSettings: jest.fn().mockResolvedValue({}),
      saveSettings: jest.fn().mockResolvedValue({}),
      getInstitutionLevel: jest
        .fn()
        .mockResolvedValue({ institution_level: 'secondary' }),
    } as unknown as jest.Mocked<CommunicationSettingsService>;
    permissions = {
      list: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<CommunicationRolePermissionsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationSettingsController],
      providers: [
        { provide: CommunicationSettingsService, useValue: settings },
        { provide: CommunicationRolePermissionsService, useValue: permissions },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationSettingsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getSettings delegates with the caller tenant', async () => {
    await controller.getSettings(req());
    expect(settings.getSettings).toHaveBeenCalledWith('t-1');
  });

  it('getInstitutionLevel delegates with the caller tenant', async () => {
    const result = await controller.getInstitutionLevel(req());
    expect(settings.getInstitutionLevel).toHaveBeenCalledWith('t-1');
    expect(result).toEqual({ institution_level: 'secondary' });
  });

  it('saveSettings delegates + audits', async () => {
    await controller.saveSettings({ enable_sms: true }, req());
    expect(settings.saveSettings).toHaveBeenCalledWith('t-1', {
      enable_sms: true,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'CommunicationSettings' }),
    );
  });

  it('listPermissions + upsertPermission delegate', async () => {
    await controller.listPermissions(req());
    expect(permissions.list).toHaveBeenCalledWith('t-1');
    await controller.upsertPermission(
      { role: 'teacher', can_send: true },
      req(),
    );
    expect(permissions.upsert).toHaveBeenCalledWith('t-1', {
      role: 'teacher',
      can_send: true,
    });
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.getSettings(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => controller.saveSettings({}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => controller.listPermissions(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.upsertPermission({ role: 'x' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
  });
});
