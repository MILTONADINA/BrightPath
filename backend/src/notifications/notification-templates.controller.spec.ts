import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationTemplatesController } from './notification-templates.controller';
import { NotificationTemplatesService } from './notification-templates.service';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { NotificationTestEntitlementGuard } from './notification-test-entitlement.guard';

describe('NotificationTemplatesController', () => {
  let controller: NotificationTemplatesController;
  let templates: Record<string, jest.Mock>;
  let notifications: Record<string, jest.Mock>;

  beforeEach(async () => {
    templates = {
      upsertTemplate: jest.fn(),
      listTemplates: jest.fn(),
      sendTest: jest.fn(),
    };
    notifications = {
      createSingle: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationTemplatesController],
      providers: [
        { provide: NotificationTemplatesService, useValue: templates },
        { provide: NotificationService, useValue: notifications },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(NotificationTestEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(NotificationTemplatesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('createNotification maps the dto to a single notification using JWT tenant', () => {
    notifications.createSingle.mockReturnValue({ id: 'n-1' });
    const user = { sub: 'u-1', tenant_id: 't-1' };
    const dto = {
      user_id: 'r-1',
      title: 'Hi',
      message: 'Body',
      type: 'sms',
      data: { k: 'v' },
    } as never;
    controller.createNotification(user, dto);
    expect(notifications.createSingle).toHaveBeenCalledWith({
      tenantId: 't-1',
      senderId: 'u-1',
      userId: 'r-1',
      title: 'Hi',
      message: 'Body',
      channelLabel: 'sms',
      data: { k: 'v' },
    });
  });

  it('createNotification defaults title and falls back to metadata', () => {
    notifications.createSingle.mockReturnValue({});
    const user = { sub: 'u-2', tenant_id: 't-2' };
    const dto = {
      user_id: 'r-2',
      message: 'Body',
      type: 'push',
      metadata: { m: 1 },
    } as never;
    controller.createNotification(user, dto);
    expect(notifications.createSingle).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Notification', data: { m: 1 } }),
    );
  });

  it('createNotification throws Forbidden when JWT has no tenant', () => {
    const user = { sub: 'u-3' };
    expect(() =>
      controller.createNotification(user, { user_id: 'r' } as never),
    ).toThrow(ForbiddenException);
    expect(notifications.createSingle).not.toHaveBeenCalled();
  });

  it('upsertTemplate forwards the user sub and dto', () => {
    templates.upsertTemplate.mockReturnValue({ id: 'tpl-1' });
    const user = { sub: 'u-4', tenant_id: 't-4' };
    const dto = { key: 'welcome' } as never;
    controller.upsertTemplate(user, dto);
    expect(templates.upsertTemplate).toHaveBeenCalledWith('u-4', dto);
  });

  it('sendTest forwards the user sub and dto', () => {
    templates.sendTest.mockReturnValue({ sent: true });
    const user = { sub: 'u-5', tenant_id: 't-5' };
    const dto = { channel: 'email' } as never;
    controller.sendTest(user, dto);
    expect(templates.sendTest).toHaveBeenCalledWith('u-5', dto);
  });

  it('listTemplates forwards only the authenticated user identity', () => {
    templates.listTemplates.mockReturnValue([{ id: 'tpl-1' }]);
    const user = { sub: 'u-5', tenant_id: 't-5' };

    controller.listTemplates(user);

    expect(templates.listTemplates).toHaveBeenCalledWith('u-5');
  });

  it('wires a channel-aware entitlement guard onto the test-send route', () => {
    const guards =
      (Reflect.getMetadata(
        GUARDS_METADATA,
        NotificationTemplatesController.prototype.sendTest,
      ) as Array<{ name?: string }> | undefined) ?? [];

    expect(guards.map((guard) => guard.name)).toContain(
      'NotificationTestEntitlementGuard',
    );
  });
});
