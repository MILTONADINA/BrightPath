import {
  GUARDIAN_PAUSED_REASON,
  pausedEverywhere,
} from '../identity/guardian-hold-recipient.helper';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { EmailService } from './email/email.service';
import { edgeInvocationAdmitted } from '../common/edge-function-registry.helper';
import { refuseFirstReleaseEdgeOperation } from '../common/first-release-edge-refusal.helper';
import {
  consumePaidCommunicationDispatchPermit,
  isPaidCommunicationChannel,
  type PaidCommunicationDispatchPermit,
} from './communication-paid-dispatch-governance.helper';

export type DispatchCommunication = {
  id: string;
  type: string;
  subject: string;
  body: string | null;
};

export type DispatchRecipient = {
  id: string;
  recipient_id: string | null;
  delivery_status: string | null;
};

export async function dispatchCommunicationRecipients(
  prisma: PrismaService,
  email: EmailService,
  supabase: SupabaseService,
  tenantId: string,
  communication: DispatchCommunication,
  paidPermit?: PaidCommunicationDispatchPermit,
): Promise<{ sent: number; total: number }> {
  if (communication.type === 'sms' || communication.type === 'whatsapp') {
    refuseFirstReleaseEdgeOperation();
  }
  if (isPaidCommunicationChannel(communication.type)) {
    if (
      !consumePaidCommunicationDispatchPermit(
        paidPermit,
        tenantId,
        communication,
      )
    ) {
      throw new ForbiddenException(
        'Paid communication dispatch is not authorized',
      );
    }
    const recipientCount = await prisma.communication_recipients.count({
      where: { tenant_id: tenantId, communication_id: communication.id },
    });
    if (recipientCount !== paidPermit.recipientCount) {
      throw new ConflictException(
        'Paid communication recipient set changed before dispatch',
      );
    }
  }

  let cursor: string | undefined;
  let sent = 0;
  let total = 0;
  for (;;) {
    const recipients = await prisma.communication_recipients.findMany({
      where: { tenant_id: tenantId, communication_id: communication.id },
      select: { id: true, recipient_id: true, delivery_status: true },
      orderBy: { id: 'asc' },
      take: 100,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (recipients.length === 0) break;
    const outcomes = await Promise.all(
      recipients.map((recipient) =>
        dispatchCommunicationRecipient(
          prisma,
          email,
          supabase,
          tenantId,
          communication,
          recipient,
        ),
      ),
    );
    sent += outcomes.filter((status) => status === 'sent').length;
    total += recipients.length;
    if (recipients.length < 100) break;
    cursor = recipients[recipients.length - 1].id;
  }
  return { sent, total };
}

async function dispatchCommunicationRecipient(
  prisma: PrismaService,
  email: EmailService,
  supabase: SupabaseService,
  tenantId: string,
  communication: DispatchCommunication,
  recipient: DispatchRecipient,
): Promise<string> {
  if (recipient.delivery_status !== 'pending' || !recipient.recipient_id) {
    return recipient.delivery_status === 'sent' ? 'sent' : 'failed';
  }
  const claimed = await prisma.communication_recipients.updateMany({
    where: {
      id: recipient.id,
      tenant_id: tenantId,
      delivery_status: 'pending',
    },
    data: { delivery_status: 'queued', updated_at: new Date() },
  });
  if (claimed.count !== 1) return 'failed';
  // Feature 21 P3-34: the list was fixed when queued; a hold since then wins.
  if (await pausedEverywhere(prisma, tenantId, recipient.recipient_id)) {
    await dropPausedRecipient(prisma, tenantId, recipient.id);
    return 'failed';
  }

  const profile = await prisma.profiles.findFirst({
    where: { id: recipient.recipient_id, tenant_id: tenantId },
    select: { email: true, phone: true },
  });
  let outcome: 'sent' | 'failed' = 'failed';
  try {
    if (communication.type === 'email' && profile?.email) {
      const result = await email.sendEmail({
        to: profile.email,
        subject: communication.subject,
        text: communication.body ?? '',
      });
      outcome = result.success ? 'sent' : 'failed';
    } else if (communication.type === 'sms' && profile?.phone) {
      outcome = await dispatchPhone(
        supabase,
        tenantId,
        communication,
        recipient.id,
        profile.phone,
      );
    }
  } catch {
    outcome = 'failed';
  }
  const now = new Date();
  await prisma.communication_recipients.updateMany({
    where: { id: recipient.id, tenant_id: tenantId, delivery_status: 'queued' },
    data: {
      delivery_status: outcome,
      delivered_at: outcome === 'sent' ? now : null,
      updated_at: now,
    },
  });
  return outcome;
}

async function dropPausedRecipient(
  prisma: PrismaService,
  tenantId: string,
  id: string,
) {
  await prisma.communication_recipients.updateMany({
    where: { id, tenant_id: tenantId, delivery_status: 'queued' },
    data: { delivery_status: 'failed', updated_at: new Date() },
  });
  await prisma.audit_logs.create({
    data: {
      tenant_id: tenantId,
      action: 'communication.recipient_dropped',
      resource_type: 'communication_recipient',
      resource_id: id,
      status: 'success',
      changes: { reason: GUARDIAN_PAUSED_REASON },
    },
  });
}

async function dispatchPhone(
  supabase: SupabaseService,
  tenantId: string,
  communication: DispatchCommunication,
  recipientId: string,
  phone: string,
): Promise<'sent' | 'failed'> {
  // Feature 73 FR-011: an unadmitted Edge Function fails closed; the
  // recipient row is recorded 'failed' (retained), never 'sent'.
  if (!edgeInvocationAdmitted('send-sms', 'backend')) return 'failed';
  try {
    const result = await supabase.getClient().functions.invoke('send-sms', {
      body: {
        tenant_id: tenantId,
        phone_number: phone,
        message: communication.body ?? '',
      },
      headers: {
        'x-idempotency-key': `communication:${communication.id}:${recipientId}`,
      },
    });
    const body = result.data as {
      success?: unknown;
      simulation?: unknown;
    } | null;
    return !result.error && body?.success === true && body.simulation !== true
      ? 'sent'
      : 'failed';
  } catch {
    return 'failed';
  }
}
