import { randomUUID } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalizePhone } from '../common/phone-normalization.helper';
import { SendInvoiceReminderDto } from './dto/send-invoice-reminder.dto';
import { reconcileGuardianReminderContacts } from './finance-reminder-contacts.helper';

/**
 * Outcome of an actual fee-reminder delivery attempt.
 *
 * `sent`    — SMTP or the trusted phone relay confirmed provider acceptance.
 * `queued`  — accepted for a channel delivered elsewhere (`sms`, `whatsapp`,
 *             or `in_app`) when no trusted relay was supplied here.
 * `failed`  — an attempted local or relayed delivery could not be performed.
 */
export type ReminderDeliveryOutcome = {
  status: 'sent' | 'queued' | 'failed';
  message?: string;
};

export interface ReminderPayload {
  channel: string;
  emails?: string[];
  phones?: string[];
  tenantId?: string;
  subject?: string;
  message?: string;
  relay?: Pick<SupabaseClient, 'functions'>;
}

type ReminderContacts = { emails: string[]; phones: string[] };
const MAX_REMINDER_GUARDIANS = 25;
const MAX_REMINDER_PROFILES = MAX_REMINDER_GUARDIANS + 1;

/**
 * R16-06: perform the ACTUAL fee-reminder delivery and report a truthful outcome.
 *
 * The previous sendReminder() unconditionally wrote fee_reminder_logs.status =
 * 'sent' and returned { success: true } without sending anything — a fabricated
 * delivery that lied to the bursar's success toast AND inflated the reminder
 * delivery-rate dashboard (FinanceFeeRemindersService.stats counts 'sent').
 *
 * Email is sent via SMTP. SMS and WhatsApp use their service-role-only edge
 * relays from this trusted backend; no browser JWT or client-selected recipient
 * reaches those arbitrary-content provider endpoints.
 */
export async function deliverInvoiceReminder(
  payload: ReminderPayload,
): Promise<ReminderDeliveryOutcome> {
  if (payload.channel === 'in_app') {
    return { status: 'queued' };
  }

  if (payload.channel === 'sms' || payload.channel === 'whatsapp') {
    // Preserve the delivery helper's existing contract for callers that only
    // record phone reminders: this backend cannot claim a provider send unless
    // a trusted service-role relay was explicitly supplied.
    if (!payload.relay) return { status: 'queued' };
    return deliverPhoneReminder(payload);
  }

  const recipients = (payload.emails ?? []).filter((e) => !!e);
  if (recipients.length === 0) {
    return { status: 'failed', message: 'No recipient email addresses' };
  }

  const host = process.env.SMTP_HOST;
  if (!host) {
    // No fabricated success: surface that nothing was sent so the bursar UI and
    // the delivery-rate stats reflect reality.
    return { status: 'failed', message: 'Email provider not configured' };
  }

  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    await transporter.sendMail({
      from:
        process.env.MAIL_FROM ??
        process.env.EMAIL_FROM ??
        'no-reply@brightpath.africa',
      to: recipients,
      subject: payload.subject ?? 'Payment reminder',
      text: payload.message ?? 'You have an outstanding fee invoice.',
    });
    return { status: 'sent' };
  } catch (err) {
    return {
      status: 'failed',
      message: (err as Error)?.message ?? 'Reminder delivery failed',
    };
  }
}

async function deliverPhoneReminder(
  payload: ReminderPayload,
): Promise<ReminderDeliveryOutcome> {
  const phones = unique(payload.phones ?? []);
  if (phones.length === 0) {
    return { status: 'failed', message: 'No phone number available' };
  }
  if (!payload.relay || !payload.tenantId) {
    return { status: 'failed', message: 'Messaging provider not configured' };
  }

  const message = payload.message ?? 'You have an outstanding fee invoice.';
  const bodies =
    payload.channel === 'sms'
      ? phones.map((phone) => ({
          functionName: 'send-sms',
          body: { phone_number: phone, message, tenant_id: payload.tenantId },
        }))
      : [
          {
            functionName: 'send-whatsapp',
            body: { to: phones, message, tenant_id: payload.tenantId },
          },
        ];
  const attempts = await Promise.all(
    bodies.map(async ({ functionName, body }) => {
      try {
        const result = await payload.relay!.functions.invoke(functionName, {
          body,
          headers: {
            'x-idempotency-key': `invoice-reminder:${payload.tenantId}:${payload.channel}:${randomUUID()}`,
          },
        });
        return result.error == null && relayAccepted(result.data);
      } catch {
        return false;
      }
    }),
  );
  const delivered = attempts.filter(Boolean).length;
  if (delivered === 0) {
    return { status: 'failed', message: 'Failed to send reminder' };
  }
  return {
    status: 'sent',
    ...(delivered < attempts.length
      ? { message: `${delivered} of ${attempts.length} reminders sent` }
      : {}),
  };
}

function relayAccepted(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { success?: unknown }).success === true
  );
}

function unique(values: Array<string | null | undefined>): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => value?.trim())
        .filter((value): value is string => !!value),
    ),
  );
}

/** Resolve invoice recipients exclusively from tenant-scoped server data. */
export async function resolveInvoiceReminderContacts(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
): Promise<{ contacts: ReminderContacts; studentName: string }> {
  const [student, links, tenant] = await Promise.all([
    prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: {
        first_name: true,
        last_name: true,
        profile_id: true,
        guardian_phone: true,
        guardian_email: true,
      },
    }),
    prisma.student_guardians.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        guardians: { is: { tenant_id: tenantId } },
      },
      select: {
        guardians: {
          select: {
            user_id: true,
            phone_primary: true,
            email: true,
            sms_opt_in: true,
            email_opt_in: true,
          },
        },
      },
      take: MAX_REMINDER_GUARDIANS,
    }),
    prisma.tenants.findFirst({
      where: { id: tenantId },
      select: { country_code: true },
    }),
  ]);
  if (!student || !tenant) throw new NotFoundException('Invoice not found');

  const profileIds = unique([
    student.profile_id,
    ...links.map((link) => link.guardians.user_id),
  ]);
  const profiles = profileIds.length
    ? await prisma.profiles.findMany({
        where: { id: { in: profileIds }, tenant_id: tenantId },
        select: { id: true, phone: true, email: true },
        take: MAX_REMINDER_PROFILES,
      })
    : [];
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const studentProfile = student.profile_id
    ? profileById.get(student.profile_id)
    : undefined;
  const directPhones = unique([
    canonicalizePhone(studentProfile?.phone, tenant.country_code),
  ]);
  const directEmails = unique([studentProfile?.email]);
  const guardianContacts = reconcileGuardianReminderContacts({
    countryCode: tenant.country_code,
    fallbackPhones: [student.guardian_phone],
    fallbackEmails: [student.guardian_email],
    guardians: links.map(({ guardians: guardian }) => {
      const linkedProfile = guardian.user_id
        ? profileById.get(guardian.user_id)
        : undefined;
      return {
        smsOptIn: guardian.sms_opt_in,
        emailOptIn: guardian.email_opt_in,
        phones: [guardian.phone_primary, linkedProfile?.phone],
        emails: [guardian.email, linkedProfile?.email],
      };
    }),
  });
  return {
    contacts: {
      // Guardian contacts are fallbacks. A student profile that already has a
      // channel address must behave exactly as before and receive one reminder,
      // rather than unexpectedly fanning out to every linked guardian.
      phones: directPhones.length > 0 ? directPhones : guardianContacts.phones,
      emails: directEmails.length > 0 ? directEmails : guardianContacts.emails,
    },
    studentName: `${student.first_name} ${student.last_name}`.trim(),
  };
}

export async function sendResolvedInvoiceReminder(
  prisma: PrismaService,
  relay: Pick<SupabaseClient, 'functions'>,
  tenantId: string,
  invoiceId: string,
  dto: SendInvoiceReminderDto,
) {
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      students: { tenant_id: tenantId, deleted_at: null },
    },
    select: {
      id: true,
      student_id: true,
      invoice_number: true,
      balance: true,
      currency: true,
    },
  });
  if (!invoice) throw new NotFoundException('Invoice not found');
  const { contacts, studentName } = await resolveInvoiceReminderContacts(
    prisma,
    tenantId,
    invoice.student_id,
  );
  const channel = dto.channel ?? 'email';
  const log = await prisma.fee_reminder_logs.create({
    data: {
      tenant_id: tenantId,
      invoice_id: invoiceId,
      student_id: invoice.student_id,
      channel,
      status: 'queued',
      sent_at: null,
    },
  });
  const outcome = await deliverInvoiceReminder({
    channel,
    emails: contacts.emails,
    phones: contacts.phones,
    tenantId,
    relay,
    subject: dto.subject ?? `Reminder: Invoice ${invoice.invoice_number}`,
    message:
      dto.message ??
      `Reminder: Invoice ${invoice.invoice_number} for ${studentName} has an outstanding balance of ${invoice.currency ?? 'KES'} ${String(invoice.balance ?? 0)}.`,
  });
  await prisma.fee_reminder_logs.update({
    where: { id: log.id, tenant_id: tenantId },
    data: {
      status: outcome.status,
      sent_at: outcome.status === 'sent' ? new Date() : null,
      updated_at: new Date(),
    },
  });
  return {
    success: outcome.status !== 'failed',
    log_id: log.id,
    status: outcome.status,
    ...(outcome.message ? { message: outcome.message } : {}),
  };
}
