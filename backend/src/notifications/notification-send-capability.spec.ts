import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  COMM_SEND_PERMISSION_KEY,
  CommSendPermissionGuard,
} from '../communication/comm-send-permission.guard';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
} from '../communication/outbox/comm-capability-grants';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationTemplatesController } from './notification-templates.controller';
import { NotificationBroadcastController } from './notification-broadcast.controller';

function contextFor(
  handler: (...args: never[]) => unknown,
  cls: abstract new (...args: never[]) => unknown,
  body: Record<string, unknown>,
): ExecutionContext {
  const request = {
    user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
    authorizedRoles: ['teacher'],
    body,
  };
  return {
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('SEC-F2 route-originated notification sends require the communication capability', () => {
  const prisma = {
    communication_role_permissions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const guard = new CommSendPermissionGuard(
    new Reflector(),
    prisma as unknown as PrismaService,
    new DenyAllCommCapabilityGrants(),
  );

  it('SEC-F2 POST /notifications is gated by communication.message.send (kind send, body channel)', () => {
    const handler =
      NotificationTemplatesController.prototype.createNotification;
    expect(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []).toContain(
      CommSendPermissionGuard,
    );
    expect(Reflect.getMetadata(COMM_SEND_PERMISSION_KEY, handler)).toEqual({
      kind: 'send',
      bodyChannelField: 'type',
    });
  });

  it('SEC-F2 POST /notifications/bulk is gated by communication.broadcast.send', () => {
    const handler = NotificationBroadcastController.prototype.createBulk;
    expect(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []).toContain(
      CommSendPermissionGuard,
    );
    expect(Reflect.getMetadata(COMM_SEND_PERMISSION_KEY, handler)).toEqual({
      kind: 'broadcast',
      channel: 'in_app',
    });
  });

  it('SEC-F2 a teacher SMS to an arbitrary parent is refused while no grant source exists', async () => {
    const ctx = contextFor(
      NotificationTemplatesController.prototype.createNotification,
      NotificationTemplatesController,
      {
        user_id: 'parent-school-b',
        type: 'sms',
        title: 'School Bursar',
        message: 'Pay now',
      },
    );
    await expect(guard.canActivate(ctx)).rejects.toThrow(
      new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
    );
    // Capability is asked before any matrix read.
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('SEC-F2 a caller-authored bulk push is refused while no grant source exists', async () => {
    const ctx = contextFor(
      NotificationBroadcastController.prototype.createBulk,
      NotificationBroadcastController,
      { notifications: [] },
    );
    await expect(guard.canActivate(ctx)).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
  });
});
