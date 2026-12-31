/**
 * features/feature-09 FR-024 class check. The legacy send controllers already
 * gate their dispatch routes with CommSendPermissionGuard, yet PATCH/DELETE
 * /communication/announcements/:id and PATCH /communication/messages/:id were
 * found changing sent content on role labels alone. This census reads the real
 * route metadata of every controller that hosts a CommSendPermissionGuard route
 * and requires each other mutating handler either to carry a capability guard
 * or to be named below with the reason it is not a send step. A new unguarded
 * mutation fails here until it is gated or reviewed.
 *
 * FR-024 carries no registered requirement id (feature 09 decision 2026-11-27),
 * so the titles say NOT_PROVEN and credit no row.
 */
import { RequestMethod } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationExtendedMessagesController } from './communication-extended-messages.controller';
import { CommunicationController } from './communication.controller';
import { CommunicationsController } from './communications.controller';
import { SmsController } from './sms/sms.controller';
import { HodAnnouncementsController } from '../hod/hod-announcements.controller';
import { NotificationBroadcastController } from '../notifications/notification-broadcast.controller';
import { NotificationTemplatesController } from '../notifications/notification-templates.controller';
import { ReportCardEmailController } from '../notifications/report-card-email.controller';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import {
  COMM_ROUTE_CAPABILITY_KEY,
  COMM_SEND_PERMISSION_KEY,
  CommCapabilityRouteGuard,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';

const NO_ID =
  'NOT_PROVEN (FR-024 carries no registered requirement id: feature 09 decision 2026-11-27)';

type ControllerClass = abstract new (...args: never[]) => object;

const SEND_CONTROLLERS: ControllerClass[] = [
  CommunicationAnnouncementsController,
  CommunicationBroadcastsController,
  CommunicationExtendedMessagesController,
  CommunicationController,
  CommunicationsController,
  SmsController,
  HodAnnouncementsController,
  NotificationBroadcastController,
  NotificationTemplatesController,
  ReportCardEmailController,
  CommunicationApprovalsController,
];

/** Reviewed mutations that are not a send step, with the reason. */
const NOT_A_SEND_STEP: Record<string, string> = {
  'CommunicationBroadcastsController.markNotificationsRead':
    "the recipient's own read state",
  'CommunicationExtendedMessagesController.archive':
    "the recipient's own mailbox state",
  'CommunicationController.deleteMessage':
    'OPEN: one route is both sender retraction and recipient own-copy removal; splitting it needs a product decision',
  'CommunicationsController.createDraft':
    'a private draft; its dispatch route carries CommSendPermissionGuard',
  'CommunicationsController.attach':
    'draft recipients; dispatch rechecks capability and audience',
  'CommunicationsController.remove': 'deletes an unsent own draft',
  'NotificationBroadcastController.notifyGradeRelease':
    'academic release notification; the release authority is checked server-side (SEC-F13), not a feature 09 send',
  'NotificationBroadcastController.registerDeviceToken':
    "the caller's own device registration",
  'NotificationBroadcastController.unregisterDeviceToken':
    "the caller's own device registration",
  'NotificationTemplatesController.upsertTemplate':
    'template configuration; sends through it are gated',
  'NotificationTemplatesController.sendTest':
    'a self-addressed test behind NotificationTestEntitlementGuard',
};

const MUTATING = new Set<RequestMethod>([
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
]);

interface Handler {
  key: string;
  fn: object;
}

function mutatingHandlers(controller: ControllerClass): Handler[] {
  const proto: object = controller.prototype;
  return Object.getOwnPropertyNames(proto).flatMap((name) => {
    const descriptor = Object.getOwnPropertyDescriptor(proto, name);
    const fn: unknown = descriptor?.value;
    if (name === 'constructor' || typeof fn !== 'function') return [];
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, fn);
    if (typeof method !== 'number' || !MUTATING.has(method)) return [];
    return [{ key: `${controller.name}.${name}`, fn }];
  });
}

function capabilityGated(fn: object): boolean {
  const guards: unknown = Reflect.getMetadata(GUARDS_METADATA, fn);
  const list: unknown[] = Array.isArray(guards) ? guards : [];
  if (list.includes(CommSendPermissionGuard)) {
    return Reflect.getMetadata(COMM_SEND_PERMISSION_KEY, fn) !== undefined;
  }
  if (list.includes(CommCapabilityRouteGuard)) {
    return Reflect.getMetadata(COMM_ROUTE_CAPABILITY_KEY, fn) !== undefined;
  }
  return false;
}

const ALL = SEND_CONTROLLERS.flatMap(mutatingHandlers);

describe(`feature-09 FR-024 send-step capability census ${NO_ID}`, () => {
  it(`FR-024 every controller in the census hosts at least one send-guarded route ${NO_ID}`, () => {
    for (const controller of SEND_CONTROLLERS) {
      const gated = mutatingHandlers(controller).filter((h) =>
        capabilityGated(h.fn),
      );
      expect({ controller: controller.name, gated: gated.length > 0 }).toEqual({
        controller: controller.name,
        gated: true,
      });
    }
  });

  it(`FR-024 every mutating handler is capability-gated or reviewed as not a send step ${NO_ID}`, () => {
    const unreviewed = ALL.filter(
      (h) => !capabilityGated(h.fn) && !(h.key in NOT_A_SEND_STEP),
    ).map((h) => h.key);
    expect(unreviewed).toEqual([]);
  });

  it(`FR-024 a reviewed exception that is now gated or gone is removed from the list ${NO_ID}`, () => {
    const live = new Map(ALL.map((h) => [h.key, h.fn]));
    const stale = Object.keys(NOT_A_SEND_STEP).filter((key) => {
      const fn = live.get(key);
      return fn === undefined || capabilityGated(fn);
    });
    expect(stale).toEqual([]);
  });

  it(`FR-024 the announcement and message edit routes found by the 2026-12-17 sweep are gated ${NO_ID}`, () => {
    const gated = new Set(
      ALL.filter((h) => capabilityGated(h.fn)).map((h) => h.key),
    );
    for (const key of [
      'CommunicationAnnouncementsController.updateAnnouncement',
      'CommunicationAnnouncementsController.deleteAnnouncement',
      'CommunicationController.updateMessage',
    ]) {
      expect(gated.has(key)).toBe(true);
    }
  });
});
