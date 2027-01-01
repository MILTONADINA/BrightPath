import type { PrismaService } from '../prisma/prisma.service';
import type { QueueService } from '../queues/queue.service';
import type { QueueTransactionClient } from '../queues/pg-queue.service';
import type { Notification } from './notification-push.service';
import type { SmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';

/** Contact addresses for the queued channels, read BEFORE the transaction. */
export interface ChannelContacts {
  email: string | null;
  phone: string | null;
}

/** Per-channel enqueue outcome: queued, or the reason the channel failed. */
export type ChannelEnqueueOutcome = { ok: true } | { ok: false; reason: Error };

export async function resolveChannelContacts(
  prisma: PrismaService,
  n: Pick<Notification, 'userId' | 'tenantId' | 'channels'>,
): Promise<ChannelContacts> {
  const wantsEmail = n.channels.includes('email');
  const wantsSms = n.channels.includes('sms');
  if (!wantsEmail && !wantsSms) return { email: null, phone: null };
  // Defense-in-depth: lookup scoped to the notification's tenant (R45-01).
  const user = await prisma.profiles.findFirst({
    where: { id: n.userId, tenant_id: n.tenantId },
    select: { email: true, phone: true },
  });
  return {
    email: wantsEmail ? (user?.email ?? null) : null,
    phone: wantsSms ? (user?.phone ?? null) : null,
  };
}

function smsGovernance(n: Notification): SmsDispatchContext {
  // SEC-F2: a route-originated send (a human sender) is never a pre-authorized
  // system alias. It carries actorKind 'route', the human actor and NO
  // permissionVerified claim, so reserveSmsDispatch refuses it
  // (SMS_POLICY_NOT_VERIFIED) and SmsService refuses a route-direct send
  // (FR-023): paid SMS from a person goes only through the communication
  // outbox, which resolves the capability and the relationship audience.
  if (n.sender) {
    return {
      reservationKey: `notification:${n.id}`,
      channel: 'sms',
      audience: 'send',
      actorId: n.sender.actorId,
      actorKind: 'route',
      permissionVerified: false,
      throttleClaimed: false,
    } satisfies SmsDispatchContext;
  }
  // Attendance/fee notification fan-out is a system alias of the paid SMS
  // channel. Carry an explicit, stable governance identity through the
  // durable job so the worker reaches the same pre-provider entitlement and
  // reservation boundary as the dedicated SMS routes.
  return {
    reservationKey: `notification:${n.id}`,
    channel: 'sms',
    audience: 'send',
    actorId: 'system:notifications',
    actorKind: 'system_notification',
    permissionVerified: true,
    throttleClaimed: false,
  } satisfies SmsDispatchContext;
}

/**
 * FR-001: enqueue the email/SMS jobs on the SAME transaction client that
 * created the notification row, so the notification and its delivery jobs
 * commit or roll back together (never a committed notification without its
 * job, never a job without its notification). A missing contact is a
 * per-channel failure, not a transaction failure; an enqueue error aborts the
 * whole transaction.
 */
export async function enqueueChannelJobs(
  queue: QueueService,
  tx: QueueTransactionClient,
  n: Notification,
  contacts: ChannelContacts,
): Promise<Map<string, ChannelEnqueueOutcome>> {
  const out = new Map<string, ChannelEnqueueOutcome>();
  if (n.channels.includes('email')) {
    if (!contacts.email) {
      out.set('email', {
        ok: false,
        reason: new Error(`No email on file for user ${n.userId}`),
      });
    } else {
      await queue.sendEmail(
        {
          to: contacts.email,
          subject: n.title,
          template: 'notification',
          context: { title: n.title, message: n.message, type: n.type },
          // The person, not only the address: a hold placed while the job
          // waits is found even when the address has changed since.
          recipientId: n.userId,
          tenantId: n.tenantId,
        },
        tx,
      );
      out.set('email', { ok: true });
    }
  }
  if (n.channels.includes('sms')) {
    if (!contacts.phone) {
      out.set('sms', {
        ok: false,
        reason: new Error(`No phone on file for user ${n.userId}`),
      });
    } else {
      await queue.sendSMS(
        {
          to: contacts.phone,
          message: `${n.title}: ${n.message}`,
          recipientId: n.userId,
          tenantId: n.tenantId,
          governance: smsGovernance(n),
        },
        tx,
      );
      out.set('sms', { ok: true });
    }
  }
  return out;
}
