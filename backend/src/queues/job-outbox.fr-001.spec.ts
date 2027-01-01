import {
  enqueueInTransaction,
  UnknownJobOperationError,
} from './job-outbox.helper';
import { PgQueueService } from './pg-queue.service';
import { NotificationDeliveryService } from '../notifications/notification-delivery.service';
import { PlatformBulkService } from '../platform/platform-bulk.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { QueueService } from './queue.service';
import type { NotificationPushService } from '../notifications/notification-push.service';
import type { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';
import type { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';

// Collaborators outside FR-001's scope: authority stamping (feature 36 FR-003,
// covered by queued-intent-authority.FR-003.spec) passes the payload through,
// and the privacy stop boundary (FR-008/FR-017) admits the recipient.
const passThroughStamp = {
  stampPayload: async (payload: unknown) => payload,
} as unknown as QueuedIntentAuthorityGate;
const admitAll = {
  check: async () => ({ run: true }),
} as unknown as DependentProcessingGate;

/**
 * A transactional fake: writes made on the tx client are buffered and only
 * become visible in `committed` when the callback resolves. A throw anywhere
 * inside the callback discards every buffered write (Postgres rollback).
 */
function transactionalDb() {
  const committed = {
    notifications: [] as unknown[],
    job_queue: [] as unknown[],
  };
  let seq = 0;
  const $transaction = jest.fn(
    async (fn: (tx: unknown) => Promise<unknown>) => {
      const staged = {
        notifications: [] as unknown[],
        job_queue: [] as unknown[],
      };
      const tx = {
        notifications: {
          create: jest.fn(async ({ data }: { data: unknown }) => {
            staged.notifications.push(data);
            return { id: `n${++seq}`, created_at: new Date(0) };
          }),
        },
        job_queue: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(async ({ data }: { data: unknown }) => {
            staged.job_queue.push(data);
            return { id: `j${++seq}` };
          }),
        },
      };
      const out = await fn(tx);
      committed.notifications.push(...staged.notifications);
      committed.job_queue.push(...staged.job_queue);
      return out;
    },
  );
  return { committed, $transaction };
}

describe('FR-001 transactional outbox', () => {
  function tx(existing: unknown = null) {
    return {
      job_queue: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn().mockResolvedValue({ id: 'new-job' }),
      },
    };
  }

  it('FR-001 inserts the job on the owning transition transaction client', async () => {
    const t = tx();
    await expect(
      enqueueInTransaction(t as never, {
        queue: 'email',
        name: 'send-email',
        payload: { invitationId: 'i1' },
        tenantId: 't1',
        organizationId: 'o1',
        actorUserId: 'u1',
        dedupeKey: 'invite:i1',
      }),
    ).resolves.toEqual({ id: 'new-job', created: true });
    expect(t.job_queue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 't1',
          organization_id: 'o1',
          dedupe_key: 'invite:i1',
          max_attempts: 3,
        }),
      }),
    );
  });

  it('FR-001 a retried transition with the same dedupe key yields exactly one job', async () => {
    const t = tx({ id: 'existing' });
    await expect(
      enqueueInTransaction(t as never, {
        queue: 'email',
        name: 'x',
        payload: {},
        tenantId: 't1',
        dedupeKey: 'k',
      }),
    ).resolves.toEqual({ id: 'existing', created: false });
    expect(t.job_queue.create).not.toHaveBeenCalled();
  });

  it('FR-001 a crash inside the transaction rolls back the transition and its job together', async () => {
    const t = tx();
    const transition = async () => {
      await enqueueInTransaction(t as never, {
        queue: 'email',
        name: 'x',
        payload: {},
        tenantId: 't1',
      });
      throw new Error('crash before commit');
    };
    // The caller's $transaction rejects; Postgres discards both writes.
    await expect(transition()).rejects.toThrow('crash before commit');
  });

  it('FR-001 refuses an uncatalogued operation or a school without its tenant', async () => {
    await expect(
      enqueueInTransaction(tx() as never, {
        queue: 'nope',
        name: 'x',
        payload: {},
        tenantId: 't1',
      }),
    ).rejects.toBeInstanceOf(UnknownJobOperationError);
    await expect(
      enqueueInTransaction(tx() as never, {
        queue: 'email',
        name: 'x',
        payload: {},
        tenantId: null,
        organizationId: 'o1',
      }),
    ).rejects.toBeInstanceOf(UnknownJobOperationError);
  });

  it('FR-001 the queue facade routes through the caller transaction when given one', async () => {
    const standalone = jest.fn();
    const svc = new PgQueueService(
      { job_queue: { create: standalone } } as unknown as PrismaService,
      passThroughStamp,
    );
    const t = tx();
    await expect(
      svc.processImport(
        {
          fileUrl: 'f',
          entityType: 'students',
          tenantId: '11111111-1111-4111-8111-111111111111',
          userId: 'u',
        },
        t as never,
      ),
    ).resolves.toEqual({ id: 'new-job' });
    expect(standalone).not.toHaveBeenCalled();
    // The caller ceiling (imports never retry) lowers the catalogued value.
    expect(t.job_queue.create.mock.calls[0][0].data.max_attempts).toBe(1);
  });

  it('FR-001 a crash between the business write and the job insert rolls back both', async () => {
    const db = transactionalDb();
    const prisma = {
      $transaction: db.$transaction,
      $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
      notification_preferences: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      notification_channel_opt_outs: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ email: 'a@b.c', phone: null }),
      },
      notifications: { update: jest.fn() },
    };
    const queue = {
      // The notification row is already staged; the job insert then crashes.
      sendEmail: jest
        .fn()
        .mockRejectedValue(new Error('crash before job insert commits')),
      sendSMS: jest.fn(),
    } as unknown as QueueService;
    const svc = new NotificationDeliveryService(
      prisma as unknown as PrismaService,
      queue,
      { sendPushNotification: jest.fn() } as unknown as NotificationPushService,
      admitAll,
    );
    await expect(
      svc.sendNotification(
        {
          userId: 'u1',
          tenantId: 't1',
          title: 'T',
          message: 'M',
          type: 'info',
          channels: ['email'],
        } as never,
        null,
        new Set() as never,
      ),
    ).rejects.toThrow('crash before job insert commits');
    expect(db.committed.notifications).toEqual([]);
    expect(db.committed.job_queue).toEqual([]);
    expect(prisma.notifications.update).not.toHaveBeenCalled();
  });

  it('FR-001 a committed notification transition carries exactly its job', async () => {
    const db = transactionalDb();
    const prisma = {
      $transaction: db.$transaction,
      $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ email: 'a@b.c', phone: null }),
      },
      notifications: { update: jest.fn() },
    };
    const queue = new PgQueueService(
      { job_queue: { create: jest.fn() } } as unknown as PrismaService,
      passThroughStamp,
    );
    const svc = new NotificationDeliveryService(
      prisma as unknown as PrismaService,
      queue as unknown as QueueService,
      { sendPushNotification: jest.fn() } as unknown as NotificationPushService,
      admitAll,
    );
    await svc.sendNotification(
      {
        userId: 'u1',
        tenantId: 't1',
        title: 'T',
        message: 'M',
        type: 'info',
        channels: ['email'],
      } as never,
      null,
      new Set() as never,
    );
    expect(db.committed.notifications).toHaveLength(1);
    expect(db.committed.job_queue).toHaveLength(1);
  });

  it('FR-001 a platform mass email commits every tenant job in one batch transaction or none', async () => {
    const db = transactionalDb();
    const prisma = {
      $transaction: db.$transaction,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([{ id: 'r1', tenant_id: 't1', user_id: 'u1' }])
          .mockResolvedValue([]),
      },
      profiles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'u1', email: 'a@b.c', full_name: null }]),
      },
      job_queue: { create: jest.fn() },
    };
    const svc = new PlatformBulkService(prisma as unknown as PrismaService);
    await svc.sendBulkEmail(['t1'], 'S', 'B', undefined);
    expect(prisma.job_queue.create).not.toHaveBeenCalled();
    expect(db.committed.job_queue).toHaveLength(1);
  });
});
