import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationConfigController } from './communication-config.controller';
import { DECORATORS } from '@nestjs/swagger';
import { CommunicationTemplatesService } from './communication-templates.service';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CommunicationConfigController', () => {
  let controller: CommunicationConfigController;
  let templates: jest.Mocked<CommunicationTemplatesService>;
  let delivery: jest.Mocked<CommunicationDeliveryService>;
  let permissions: jest.Mocked<CommunicationRolePermissionsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    templates = {
      setupDefaults: jest.fn().mockResolvedValue({ created: 1, skipped: 0 }),
      create: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
    } as unknown as jest.Mocked<CommunicationTemplatesService>;
    delivery = {
      getDeliveryStatus: jest.fn().mockResolvedValue({}),
      track: jest.fn().mockResolvedValue({}),
      patchBroadcast: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<CommunicationDeliveryService>;
    permissions = {
      list: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<CommunicationRolePermissionsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationConfigController],
      providers: [
        { provide: CommunicationTemplatesService, useValue: templates },
        { provide: CommunicationDeliveryService, useValue: delivery },
        { provide: CommunicationRolePermissionsService, useValue: permissions },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationConfigController);
  });

  afterEach(() => jest.clearAllMocks());

  it('setupTemplates delegates with tenant + user + audits', async () => {
    await controller.setupTemplates({ templates: [] }, req());
    expect(templates.setupDefaults).toHaveBeenCalledWith('t-1', 'u-1', {
      templates: [],
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'CommunicationTemplate' }),
    );
  });

  it('createTemplate delegates with tenant + user + audits with new id', async () => {
    const dto = {
      template_name: 'Fee Reminder',
      template_type: 'reminder',
      body_template: 'Hello',
      default_channels: ['email'],
    };
    const res = await controller.createTemplate(dto, req());
    expect(res).toEqual({ id: 'tpl-1' });
    expect(templates.create).toHaveBeenCalledWith('t-1', 'u-1', dto);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'CommunicationTemplate',
        resourceId: 'tpl-1',
      }),
    );
  });

  it('createTemplate throws Forbidden without tenant context', async () => {
    await expect(
      controller.createTemplate(
        {
          template_name: 'x',
          template_type: 'general',
          body_template: 'b',
          default_channels: ['email'],
        },
        req({ user: {} }),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(templates.create).not.toHaveBeenCalled();
  });

  it('allowedRecipients delegates to the permissions list', async () => {
    await controller.allowedRecipients(req());
    expect(permissions.list).toHaveBeenCalledWith('t-1');
  });

  it('does not advertise the ignored userId query parameter', () => {
    const parameters =
      Reflect.getMetadata(
        DECORATORS.API_PARAMETERS,
        CommunicationConfigController.prototype.allowedRecipients,
      ) ?? [];
    expect(
      parameters.map((parameter: { name?: string }) => parameter.name),
    ).not.toContain('userId');
  });

  it('deliveryStatus + track delegate', async () => {
    await controller.deliveryStatus('m-1', req());
    expect(delivery.getDeliveryStatus).toHaveBeenCalledWith('t-1', 'm-1');
    await controller.track({ messageId: 'm-1', status: 'sent' }, req());
    expect(delivery.track).toHaveBeenCalledWith('t-1', {
      messageId: 'm-1',
      status: 'sent',
    });
  });

  it('updateBroadcast delegates + audits', async () => {
    await controller.updateBroadcast('b-1', { sentCount: 5 }, req());
    expect(delivery.patchBroadcast).toHaveBeenCalledWith('t-1', 'b-1', {
      sentCount: 5,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'Broadcast', resourceId: 'b-1' }),
    );
  });

  it('throws Forbidden without tenant context', () => {
    expect(() =>
      controller.setupTemplates({ templates: [] }, req({ user: {} })),
    ).toThrow(ForbiddenException);
    expect(() => controller.allowedRecipients(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => controller.deliveryStatus('m-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.track({ messageId: 'm-1' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.updateBroadcast('b-1', {}, req({ user: {} })),
    ).toThrow(ForbiddenException);
  });
});
