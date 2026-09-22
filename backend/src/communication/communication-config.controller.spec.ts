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
import { ROLES_KEY } from '../auth/roles.decorator';
import { COMM_SENDER_ROLES } from './comm-admin.access';
import { CommunicationOperationalPermissionResponseDto } from './dto/communication-operational-permission-response.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't-1', sub: 'u-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
    authorizedRoles: ['admin'],
    authorizedRoleRows: [{ role: 'admin', organization_id: null }],
    ...over,
  }) as unknown as Request;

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
    } as unknown as jest.Mocked<CommunicationDeliveryService>;
    permissions = {
      list: jest.fn().mockResolvedValue([]),
      listOperational: jest.fn().mockResolvedValue([]),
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
    expect(templates.setupDefaults).toHaveBeenCalledWith('t-1', 'u-1', null, {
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
    expect(templates.create).toHaveBeenCalledWith('t-1', 'u-1', null, dto);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'CommunicationTemplate',
        resourceId: 'tpl-1',
      }),
    );
  });

  it('stamps the sole route-authorized school on a principal template', async () => {
    const dto = {
      template_name: 'School A notice',
      template_type: 'notice',
      body_template: 'School A only',
      default_channels: ['email'],
    };
    await controller.createTemplate(
      dto,
      req({
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      }),
    );
    expect(templates.create).toHaveBeenCalledWith(
      't-1',
      'u-1',
      'school-a',
      dto,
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

  it('allowedRecipients delegates only the route-authorized caller roles', async () => {
    await controller.allowedRecipients(req());
    expect(permissions.listOperational).toHaveBeenCalledWith('t-1', ['admin']);
    expect(permissions.list).not.toHaveBeenCalled();
  });

  it('accepts a school-scoped teacher without demanding tenant-wide authority', async () => {
    await controller.allowedRecipients(
      req({
        authorizedRoleRows: [{ role: 'teacher', organization_id: 'school-a' }],
        authorizedRoles: ['teacher'],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      }),
    );

    expect(permissions.listOperational).toHaveBeenCalledWith('t-1', [
      'teacher',
    ]);
  });

  it('canonicalizes route-authorizing aliases and preserves genuine multi-role authority', async () => {
    await controller.allowedRecipients(
      req({
        authorizedRoleRows: [
          { role: 'head_of_department', organization_id: 'school-a' },
          { role: 'school_admin', organization_id: 'school-a' },
        ],
        authorizedRoles: ['hod', 'admin'],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      }),
    );

    expect(permissions.listOperational).toHaveBeenCalledWith('t-1', [
      'hod',
      'admin',
    ]);
  });

  it('uses the assigned class_teacher policy identity instead of its implied teacher route role', async () => {
    await controller.allowedRecipients(
      req({
        authorizedRoleRows: [
          { role: 'class_teacher', organization_id: 'school-a' },
        ],
        authorizedRoles: ['teacher'],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      }),
    );

    expect(permissions.listOperational).toHaveBeenCalledWith('t-1', [
      'class_teacher',
    ]);
  });

  it.each([
    ['missing scope', { organizationScope: undefined }],
    ['missing roles', { authorizedRoles: undefined }],
    ['missing role rows', { authorizedRoleRows: undefined }],
    ['empty roles', { authorizedRoles: [] }],
    ['invalid role', { authorizedRoles: ['not-a-role'] }],
    [
      'role-row organization scope',
      {
        authorizedRoleRows: [{ role: 'admin' }],
      },
    ],
    [
      'roles inconsistent with rows',
      {
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
      },
    ],
    [
      'scope inconsistent with rows',
      {
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      },
    ],
  ])('allowedRecipients fails closed on %s', async (_label, context) => {
    await expect(
      Promise.resolve().then(() =>
        controller.allowedRecipients(req(context as Record<string, unknown>)),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(permissions.listOperational).not.toHaveBeenCalled();
  });

  it('keeps the sender role policy on the compatibility route', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        CommunicationConfigController.prototype.allowedRecipients,
      ),
    ).toEqual(COMM_SENDER_ROLES);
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

  it('publishes the exact five-field operational response contract', () => {
    const responses = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      CommunicationConfigController.prototype.allowedRecipients,
    );
    expect(responses?.['200']).toEqual(
      expect.objectContaining({
        type: CommunicationOperationalPermissionResponseDto,
        isArray: true,
      }),
    );
    for (const field of [
      'role',
      'channel',
      'can_send',
      'can_broadcast',
      'requires_approval',
    ]) {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          CommunicationOperationalPermissionResponseDto.prototype,
          field,
        ),
      ).toBeDefined();
    }
  });

  it('deliveryStatus delegates with sender authority', async () => {
    await controller.deliveryStatus('m-1', req());
    const actor = {
      userId: 'u-1',
      organizationScope: { tenantWide: true, organizationIds: [] },
      authorizedRoleRows: [{ role: 'admin', organization_id: null }],
    };
    expect(delivery.getDeliveryStatus).toHaveBeenCalledWith(
      't-1',
      'm-1',
      actor,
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
  });
});
