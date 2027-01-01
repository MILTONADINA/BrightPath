import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
import { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { double } from './push-admission.spec-helper';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { CommunicationProviderAdmissionService } from '../communication/communication-provider-admission.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { NotificationPushAdmission } from './notification-push-admission.helper';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import {
  NotificationPushService,
  type Notification,
} from './notification-push.service';

const sendEach = jest.fn();
jest.mock('firebase-admin', () => ({
  apps: [],
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  messaging: () => ({ sendEachForMulticast: sendEach }),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const note: Notification = {
  id: 'n-1',
  tenantId: TENANT,
  organizationId: SCHOOL,
  userId: 'user-1',
  title: 'Private title',
  message: 'Private payload',
  type: 'info',
  channels: ['push'],
  sender: { actorId: ACTOR },
  read: false,
  createdAt: new Date('2026-12-01T00:00:00Z'),
};

function harness(admitted = false, configured = true) {
  const decision = {
    id: 'decision-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'MESSAGING',
    operation: 'PUSH',
    provider: 'firebase',
    account_ref: 'project-1',
    environment: 'LIVE',
    country: 'KE',
    currency: null,
    valid_from: new Date('2000-01-01T00:00:00Z'),
    valid_to: new Date('2100-01-01T00:00:00Z'),
    revoked_at: null,
  };
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
    organizations: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ tenants: { country_code: 'KE' } }),
    },
    provider_operation_decisions: {
      findMany: jest.fn().mockResolvedValue(admitted ? [decision] : []),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    notification_preferences: { findFirst: jest.fn().mockResolvedValue(null) },
    message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
    notifications: {
      create: jest
        .fn()
        .mockResolvedValue({ id: note.id, created_at: note.createdAt }),
      update: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn(async (run: (tx: unknown) => Promise<unknown>) =>
      run(prisma),
    ),
  };
  const devices = {
    getDeviceTokens: jest.fn().mockResolvedValue(['test-token-1']),
  };
  const channels = new CommunicationProviderAdmissionService(
    double(PrismaService, prisma),
  );
  const grants = { isGranted: jest.fn().mockResolvedValue(true) };
  const providers = {
    assertAdmitted: jest.fn().mockResolvedValue('provider-1'),
  };
  const admission = new NotificationPushAdmission(
    double(PrismaService, prisma),
    channels,
    double(ProviderDecisionsService, providers),
    grants,
  );
  const config = new ConfigService(
    configured
      ? {
          FIREBASE_PROJECT_ID: 'project-1',
          FIREBASE_CLIENT_EMAIL: 'test@example.test',
          FIREBASE_PRIVATE_KEY: 'test-key-1',
        }
      : {},
  );
  const push = new NotificationPushService(
    config,
    double(NotificationDeviceTokensService, devices),
    admission,
  );
  push.onModuleInit();
  const queue = { sendSMS: jest.fn(), sendEmail: jest.fn() };
  const delivery = new NotificationDeliveryService(
    double(PrismaService, prisma),
    double(QueueService, queue),
    push,
    double(DependentProcessingGate, {
      check: jest.fn().mockResolvedValue({ run: true }),
    }),
  );
  return {
    push,
    devices,
    prisma,
    queue,
    delivery,
    decision,
    providers,
    grants,
    channels,
  };
}

describe('NOT_PROVEN: feature 09 FR-022 push channel admission (no registered row credit)', () => {
  beforeEach(() => {
    sendEach
      .mockReset()
      .mockResolvedValue({ successCount: 1, failureCount: 0, responses: [{}] });
  });
  afterEach(() => jest.restoreAllMocks());

  it('H6 a held recipient gets neither in-app content nor push', async () => {
    const { prisma, delivery } = harness(true);
    prisma.$queryRaw.mockResolvedValue([{ guardian_hold: true }]);
    await expect(delivery.sendNotification(note)).resolves.toBe('suppressed');
    expect(prisma.notifications.create).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
  });

  // INV-VERIFY-024: census every production source for push initiation,
  // so adding a caller outside the shared delivery boundary changes this pin.
  it('all 1 of 1 production push callers route through NotificationDeliveryService', () => {
    function callers(directory: string): string[] {
      return readdirSync(directory, { withFileTypes: true }).flatMap(
        (entry) => {
          const path = join(directory, entry.name);
          if (entry.isDirectory()) return callers(path);
          if (
            !entry.name.endsWith('.ts') ||
            /\.(spec|test|spec-helper)\.ts$/.test(entry.name)
          )
            return [];
          return /\.sendPushNotification\s*\(/.test(readFileSync(path, 'utf8'))
            ? [path]
            : [];
        },
      );
    }
    expect(callers(join(__dirname, '..'))).toEqual([
      join(__dirname, 'notification-delivery.service.ts'),
    ]);
  });

  it('credentials present without admission sends nothing and records a sanitized denial', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { push, devices, prisma } = harness();
    expect(push.fcmEnabled).toBe(true);
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(devices.getDeviceTokens).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('push.admission.denied');
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: ACTOR,
        action: 'operation.admission.denied',
        resource_type: 'provider_operation',
        resource_id: null,
        status: 'operation_not_admitted',
        changes: { operation: 'MESSAGING:PUSH', decision_id: null },
      },
    });
    expect(prisma.provider_operation_decisions.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        family: 'MESSAGING',
        operation: 'PUSH',
      },
      orderBy: [{ valid_from: 'desc' }, { id: 'asc' }],
      take: 50,
    });
    expect(JSON.stringify(prisma.audit_logs.create.mock.calls)).not.toMatch(
      /test-token|user-1|Private/,
    );
  });

  it('admitted plus credentials sends only the minimum wake to the transport', async () => {
    const { push, devices, prisma, providers, grants } = harness(true);
    await expect(push.sendPushNotification(note)).resolves.toBeUndefined();
    expect(devices.getDeviceTokens).toHaveBeenCalledWith(note.userId);
    expect(sendEach).toHaveBeenCalledTimes(1);
    expect(sendEach).toHaveBeenCalledWith({
      tokens: ['test-token-1'],
      data: { kind: 'wake', category: '', notificationId: note.id },
      android: { priority: 'high' },
      apns: { payload: { aps: { contentAvailable: true } } },
    });
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    expect(grants.isGranted).toHaveBeenCalledWith({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: ACTOR,
      capability: 'communication.message.send',
      channel: 'push',
    });
    expect(providers.assertAdmitted).toHaveBeenCalledWith(TENANT, {
      catalogue_operation_id: 'communication.push.dispatch',
      provider: 'firebase',
      product_version: 'fcm-v1',
      country: 'KE',
      currency: null,
      account_ref: 'project-1',
      signing_key_ref: null,
      environment: 'live',
      purpose: 'route.send',
    });
  });

  it('admitted with no credentials is separately not configured and never throws', async () => {
    const { push, devices } = harness(true, false);
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_CONFIGURED',
    );
    expect(devices.getDeviceTokens).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('a channel decision without the exact push capability grant sends nothing', async () => {
    const { push, grants, providers, devices } = harness(true);
    grants.isGranted.mockResolvedValue(false);
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(providers.assertAdmitted).not.toHaveBeenCalled();
    expect(devices.getDeviceTokens).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('a grant source failure refuses before the provider release check', async () => {
    const { push, grants, providers } = harness(true);
    grants.isGranted.mockRejectedValue(new Error('unavailable'));
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(providers.assertAdmitted).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('a missing grant source uses the existing deny-all source', async () => {
    const { prisma, channels, providers } = harness(true);
    const admission = new NotificationPushAdmission(
      double(PrismaService, prisma),
      channels,
      double(ProviderDecisionsService, providers),
    );
    await expect(admission.admit(note, 'project-1')).resolves.toBe(false);
    expect(providers.assertAdmitted).not.toHaveBeenCalled();
  });

  it('a capability and channel decision without provider release authority still sends nothing', async () => {
    const { push, providers, devices } = harness(true);
    providers.assertAdmitted.mockRejectedValue(
      new Error('release authority absent'),
    );
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(devices.getDeviceTokens).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('uses the real SMS provider release decision service and denies an unadmitted push operation', async () => {
    const { prisma, channels, grants } = harness(true);
    const db = {
      integration_provider_decisions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const admission = new NotificationPushAdmission(
      double(PrismaService, prisma),
      channels,
      new ProviderDecisionsService(double(PrismaService, db)),
      grants,
    );
    await expect(admission.admit(note, 'project-1')).resolves.toBe(false);
    expect(db.integration_provider_decisions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            expect.any(Object),
            { provider: 'firebase' },
            { catalogue_operation_id: 'communication.push.dispatch' },
          ],
        },
      }),
    );
  });

  it('a system producer also needs a scoped grant and its own admitted purpose', async () => {
    const { push, grants, providers } = harness(true);
    await expect(
      push.sendPushNotification({ ...note, sender: undefined }),
    ).resolves.toBeUndefined();
    expect(grants.isGranted).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: 'system:notifications',
        channel: 'push',
      }),
    );
    expect(providers.assertAdmitted).toHaveBeenCalledWith(
      TENANT,
      expect.objectContaining({ purpose: 'system_notification.send' }),
    );
    expect(sendEach).toHaveBeenCalledTimes(1);
  });

  it('loss of school facts between checks refuses without a send', async () => {
    const { push, prisma } = harness(true);
    prisma.organizations.findFirst
      .mockResolvedValueOnce({ tenants: { country_code: 'KE' } })
      .mockResolvedValueOnce(null);
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(sendEach).not.toHaveBeenCalled();
  });

  it.each([
    ['another tenant', { tenantId: '44444444-4444-4444-8444-444444444444' }],
    [
      'another school',
      { organizationId: '55555555-5555-4555-8555-555555555555' },
    ],
    ['no school', { organizationId: undefined }],
    [
      'no actor (system notification)',
      { sender: undefined, organizationId: undefined },
    ],
  ])(
    'admission for tenant A school A never enables %s',
    async (_label, change) => {
      const { push, devices } = harness(true);
      await expect(
        push.sendPushNotification({ ...note, ...change }),
      ).resolves.toBe('PUSH_NOT_ADMITTED');
      expect(devices.getDeviceTokens).not.toHaveBeenCalled();
      expect(sendEach).not.toHaveBeenCalled();
    },
  );

  it('a sibling SMS decision never enables PUSH', async () => {
    const { push, decision } = harness(true);
    decision.operation = 'SMS';
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('missing decision source denies even with a configured transport', async () => {
    const push = new NotificationPushService(
      new ConfigService({}),
      double(NotificationDeviceTokensService, {}),
    );
    push.fcmEnabled = true;
    await expect(push.sendPushNotification(note)).resolves.toBe(
      'PUSH_NOT_ADMITTED',
    );
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('delivery routes a refused push through admission, marks non-delivery and never falls back to SMS/email', async () => {
    const { delivery, prisma, queue } = harness();
    await expect(delivery.sendNotification(note)).resolves.toBe('failed');
    expect(prisma.notifications.update).toHaveBeenCalledWith({
      where: { id: note.id, tenant_id: TENANT },
      data: {
        status: 'failed',
        sent_at: null,
        error: 'push: PUSH_NOT_ADMITTED',
      },
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(prisma.notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: TENANT, channel: 'in_app' }),
      }),
    );
    expect(queue.sendSMS).not.toHaveBeenCalled();
    expect(queue.sendEmail).not.toHaveBeenCalled();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('delivery does not label not-configured push as sent', async () => {
    const { delivery, prisma } = harness(true, false);
    await expect(delivery.sendNotification(note)).resolves.toBe('failed');
    expect(prisma.notifications.update).toHaveBeenCalledWith({
      where: { id: note.id, tenant_id: TENANT },
      data: {
        status: 'failed',
        sent_at: null,
        error: 'push: PUSH_NOT_CONFIGURED',
      },
    });
  });

  it('delivery records a genuinely admitted provider success as sent', async () => {
    const { delivery, prisma } = harness(true);
    await expect(delivery.sendNotification(note)).resolves.toBe('sent');
    expect(prisma.notifications.update).toHaveBeenCalledWith({
      where: { id: note.id, tenant_id: TENANT },
      data: { status: 'sent', sent_at: expect.any(Date), error: null },
    });
    expect(sendEach).toHaveBeenCalledTimes(1);
  });
});
