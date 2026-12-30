import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationConfigController } from './communication-config.controller';
import { CommunicationExtendedMessagesController } from './communication-extended-messages.controller';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { CommunicationSettingsController } from './communication-settings.controller';
import { CommunicationController } from './communication.controller';
import { CommunicationsInboxController } from './communications-inbox.controller';
import { CommunicationsController } from './communications.controller';
import { MessagesController } from './messages.controller';
import { SmsController } from './sms/sms.controller';
import { SmsService } from './sms/sms.service';
import type { SmsSenderService } from './sms/sms-sender.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type ControllerClass = new (...args: never[]) => object;
interface IdentityCase {
  controller: ControllerClass;
  tenant: string[];
  actor: string[];
}

const CASES: IdentityCase[] = [
  {
    controller: CommunicationAnnouncementsController,
    tenant: [
      'getAnnouncements',
      'createAnnouncement',
      'getAnnouncement',
      'updateAnnouncement',
      'deleteAnnouncement',
    ],
    actor: ['getAnnouncements', 'createAnnouncement'],
  },
  {
    controller: CommunicationApprovalsController,
    tenant: ['list', 'create', 'review'],
    actor: [],
  },
  {
    controller: CommunicationBroadcastsController,
    tenant: [
      'getNotifications',
      'markNotificationsRead',
      'sendBroadcast',
      'getBroadcasts',
      'recipientCounts',
    ],
    actor: [
      'getNotifications',
      'markNotificationsRead',
      'sendBroadcast',
      'getBroadcasts',
    ],
  },
  {
    controller: CommunicationConfigController,
    tenant: ['setupTemplates', 'createTemplate'],
    actor: ['setupTemplates'],
  },
  {
    controller: CommunicationExtendedMessagesController,
    tenant: [],
    actor: ['studentMessages', 'broadcast', 'parentToSchool', 'archive'],
  },
  {
    controller: CommunicationMessagesReadController,
    tenant: ['getMessages', 'getMessage'],
    actor: ['getMessages', 'getMessage'],
  },
  {
    controller: CommunicationSettingsController,
    tenant: ['saveSettings', 'upsertPermission'],
    actor: ['saveSettings', 'upsertPermission'],
  },
  {
    controller: CommunicationController,
    tenant: ['sendMessage', 'updateMessage', 'deleteMessage'],
    actor: ['sendMessage', 'updateMessage', 'deleteMessage'],
  },
  {
    controller: CommunicationsInboxController,
    tenant: [],
    actor: ['unread'],
  },
  {
    controller: CommunicationsController,
    tenant: ['createDraft', 'send', 'remove'],
    actor: ['send', 'remove'],
  },
  {
    controller: MessagesController,
    tenant: [
      'getStats',
      'markAsRead',
      'postMarkAsRead',
      'markAsUnread',
      'getThread',
    ],
    actor: [],
  },
  {
    // features/feature-09 FR-023: both SMS routes refuse every request before any
    // identity is read; they are proved below with the real SmsService.
    controller: SmsController,
    tenant: [],
    actor: [],
  },
];

/** FR-023: the SMS routes refuse before any sender/provider is reached. */
const SMS_ROUTE_REFUSALS: Array<[string, string]> = [
  ['sendSms', ErrorCode.SMS_DIRECT_ROUTE_SEND_REFUSED],
  ['sendBulkSms', ErrorCode.SMS_BULK_OUTBOX_REQUIRED],
];

/**
 * A dependency that fails the test the moment any business method on it is
 * called. `log` (audit trail) is tolerated: some handlers write an audit row
 * before resolving the actor and that is not a business effect.
 */
const unreachableDependency = (): object =>
  new Proxy(
    {},
    {
      get: (_target, property) => {
        if (property === 'then') return undefined;
        if (property === 'log') return () => undefined;
        return () => {
          throw new Error(`service reached: ${String(property)}`);
        };
      },
    },
  );

const routedHandlers = (controller: ControllerClass): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter((name) => {
    const handler: unknown = Reflect.getOwnPropertyDescriptor(
      controller.prototype,
      name,
    )?.value;
    return (
      typeof handler === 'function' &&
      Reflect.hasMetadata(PATH_METADATA, handler) &&
      Reflect.hasMetadata(METHOD_METADATA, handler)
    );
  });

/** Places the request only in the slot @Req()/@Request()/@CurrentUser() fills. */
const buildArgs = (
  controller: ControllerClass,
  name: string,
  request: { user: Record<string, unknown> },
): unknown[] => {
  const meta: Record<string, unknown> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ?? {};
  const slots = Object.keys(meta).map((key) => ({
    index: Number(key.split(':')[1]),
    isRequest: key.startsWith('0:'),
    isUser: key.includes('__customRouteArgs__'),
  }));
  const args: unknown[] = Array.from(
    { length: Math.max(-1, ...slots.map((s) => s.index)) + 1 },
    () => ({}),
  );
  for (const slot of slots) {
    if (slot.isRequest) args[slot.index] = request;
    if (slot.isUser) args[slot.index] = request.user;
  }
  return args;
};

const invoke = (
  controller: ControllerClass,
  name: string,
  user: Record<string, unknown>,
): Promise<unknown> => {
  const instance = Reflect.construct(
    controller,
    Array.from({ length: 12 }, unreachableDependency),
  );
  const request = {
    user,
    userRoles: ['admin'],
    authorizedRoles: ['admin'],
    authorizedRoleRows: [{ role: 'admin', organization_id: 'org-1' }],
    organizationScope: { tenantWide: true, organizationIds: [] },
    headers: {},
  };
  return (async () =>
    instance[name](...buildArgs(controller, name, request)))();
};

const tenantRows = CASES.flatMap((c) =>
  c.tenant.map((name) => [c.controller.name, name, c] as const),
);
const actorRows = CASES.flatMap((c) =>
  c.actor.map((name) => [c.controller.name, name, c] as const),
);

describe('communication request identity (fail closed)', () => {
  it.each(CASES.map((c) => [c.controller.name, c] as const))(
    '%s lists only routed handlers',
    (_label, c) => {
      const routed = routedHandlers(c.controller);
      for (const name of [...c.tenant, ...c.actor]) {
        expect(routed).toContain(name);
      }
    },
  );

  it.each(tenantRows)(
    '%s.%s refuses a request without a tenant (403) and never reaches a service',
    async (_label, name, c) => {
      await expect(
        invoke(c.controller, name, { sub: 'u-1', userId: 'u-1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it.each(SMS_ROUTE_REFUSALS)(
    'SmsController.%s refuses a request without a tenant and never reaches the sender',
    async (name, code) => {
      const controller = new SmsController(
        new SmsService(unreachableDependency() as SmsSenderService),
      );
      const handler = (
        controller as unknown as Record<string, () => Promise<unknown>>
      )[name];
      const refusal = (async () =>
        handler.apply(
          controller,
          buildArgs(SmsController, name, {
            user: { sub: 'u-1', userId: 'u-1' },
          }) as [],
        ))();
      await expect(refusal).rejects.toBeInstanceOf(DomainException);
      await expect(refusal).rejects.toMatchObject({ code });
    },
  );

  it.each(actorRows)(
    '%s.%s refuses a request without an actor (401) and never reaches a service',
    async (_label, name, c) => {
      await expect(
        invoke(c.controller, name, { tenant_id: 't-1' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );
});
