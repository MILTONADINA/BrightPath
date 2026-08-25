import { createHash } from 'crypto';
import { withRecomputedBalance } from '../financial/invoice-balance.helper';
import { NotFoundException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalizePhone } from '../common/phone-normalization.helper';
import { SendInvoiceReminderDto } from './dto/send-invoice-reminder.dto';
import { reconcileGuardianReminderContacts } from './finance-reminder-contacts.helper';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { Prisma } from '@prisma/client';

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
  invoiceId?: string;
  dispatchId?: string;
  subject?: string;
  message?: string;
  relay?: Pick<SupabaseClient, 'functions'>;
}

type ReminderContacts = { emails: string[]; phones: string[] };
const MAX_REMINDER_GUARDIANS = 25;

interface ReminderGuardianLink {
  id: string;
  guardians: {
    user_id: string | null;
    phone_primary: string | null;
    email: string | null;
    sms_opt_in: boolean | null;
    email_opt_in: boolean | null;
  };
}

async function loadAllReminderGuardianLinks(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
): Promise<ReminderGuardianLink[]> {
  const links: ReminderGuardianLink[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: ReminderGuardianLink[] =
      await prisma.student_guardians.findMany({
        // INV-TRUTH-004: opt-in/contact reconciliation narrows these rows in
        // memory, so every stable guardian-link page must be exhausted first.
        where: {
          student_id: studentId,
          tenant_id: tenantId,
          guardians: { is: { tenant_id: tenantId } },
        },
        select: {
          id: true,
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
        ...createdAtCursorArgs(cursor),
        orderBy: { id: 'asc' },
        take: MAX_REMINDER_GUARDIANS,
      });
    const incomingRows = materializedPageWeight(page, () => 1);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'invoice-reminder guardian links',
    );
    materializedRows += incomingRows;
    links.push(...page);
    if (page.length < MAX_REMINDER_GUARDIANS) return links;
    cursor = { id: page[page.length - 1].id };
  }
}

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
  } catch {
    return {
      status: 'failed',
      message: 'Reminder delivery failed',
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
  if (
    !payload.relay ||
    !payload.tenantId ||
    !payload.invoiceId ||
    !payload.dispatchId
  ) {
    return { status: 'failed', message: 'Messaging provider not configured' };
  }

  const message = payload.message ?? 'You have an outstanding fee invoice.';
  const bodies: Array<{
    functionName: string;
    body: Record<string, unknown>;
    recipientIdentity: string;
  }> =
    payload.channel === 'sms'
      ? phones.map((phone) => ({
          functionName: 'send-sms',
          body: { phone_number: phone, message, tenant_id: payload.tenantId },
          recipientIdentity: phone,
        }))
      : [
          {
            functionName: 'send-whatsapp',
            body: { to: phones, message, tenant_id: payload.tenantId },
            recipientIdentity: [...phones].sort().join('\u0000'),
          },
        ];
  const attempts = await Promise.all(
    bodies.map(async ({ functionName, body, recipientIdentity }) => {
      try {
        const recipientKey = createHash('sha256')
          .update(recipientIdentity)
          .digest('hex')
          .slice(0, 24);
        const result = await payload.relay!.functions.invoke(functionName, {
          body,
          headers: {
            // dispatchId is a durable fee_reminder_logs claim created before
            // provider I/O. A reporting-log failure therefore cannot mint a
            // fresh provider identity on retry. A digest of the canonical
            // recipient keeps each SMS identity stable even if an unordered
            // guardian query returns the same recipients in another order.
            'x-idempotency-key': `invoice-reminder:${payload.tenantId}:${payload.invoiceId}:${payload.channel}:${payload.dispatchId}:${recipientKey}`,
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
    loadAllReminderGuardianLinks(prisma, tenantId, studentId),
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
        // INV-TRUTH-004: profileIds is the complete de-duplicated link input;
        // a fixed 26-row cap could drop a later guardian's only contact.
        take: profileIds.length,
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
  requestIdempotencyKey?: string,
  actorScope?: ActorOrganizationScope,
) {
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      students: { tenant_id: tenantId, deleted_at: null },
      ...invoiceOrganizationWhere(actorScope),
    },
    select: {
      id: true,
      student_id: true,
      invoice_number: true,
      // NOT the stored `balance` column. schema.prisma declares it
      // @default(dbgenerated("(total_amount - amount_paid)")), which makes
      // Prisma OMIT it from INSERTs — but the live column is
      // is_generated = NEVER with no default, so nothing computes it and rows
      // written without an explicit balance are NULL. This reminder then told a
      // family their outstanding balance was "KES 0" and asked them to pay it.
      // Derive from the ledger, exactly as every other invoice reader does.
      total_amount: true,
      amount_paid: true,
      currency: true,
    },
  });
  if (!invoice) throw new NotFoundException('Invoice not found');
  const { balance: outstanding } = withRecomputedBalance(invoice);
  const { contacts, studentName } = await resolveInvoiceReminderContacts(
    prisma,
    tenantId,
    invoice.student_id,
  );
  const channel = dto.channel ?? 'email';
  const recipients = channel === 'email' ? contacts.emails : contacts.phones;
  const claimId = requestIdempotencyKey
    ? reminderDispatchId({
        requestIdempotencyKey,
        tenantId,
        invoiceId,
        channel,
        recipients,
      })
    : undefined;
  const claimed = await claimReminderDispatch(prisma, {
    claimId,
    tenantId,
    invoiceId,
    studentId: invoice.student_id,
    channel,
  });
  if (!claimed.acquired) {
    const status = claimed.status ?? 'queued';
    return {
      success: status !== 'failed',
      log_id: claimed.id,
      status,
    };
  }
  const log = claimed;
  const outcome = await deliverInvoiceReminder({
    channel,
    emails: contacts.emails,
    phones: contacts.phones,
    tenantId,
    invoiceId,
    dispatchId: log.id,
    relay,
    subject: dto.subject ?? `Reminder: Invoice ${invoice.invoice_number}`,
    message:
      dto.message ??
      `Reminder: Invoice ${invoice.invoice_number} for ${studentName} has an outstanding balance of ${invoice.currency ?? 'KES'} ${outstanding}.`,
  });
  let reportingPending = false;
  try {
    await prisma.fee_reminder_logs.update({
      where: { id: log.id, tenant_id: tenantId },
      data: {
        status: outcome.status,
        sent_at: outcome.status === 'sent' ? new Date() : null,
        updated_at: new Date(),
      },
    });
  } catch {
    // Delivery already has an authoritative provider outcome. Keep the durable
    // queued claim so a retry observes it without repeating an ambiguous
    // external effect; report the maintenance state explicitly.
    reportingPending = true;
  }
  return {
    success: outcome.status !== 'failed',
    log_id: log.id,
    status: outcome.status,
    ...(outcome.message ? { message: outcome.message } : {}),
    ...(reportingPending ? { reporting_pending: true } : {}),
  };
}

type DispatchClaimInput = {
  claimId?: string;
  tenantId: string;
  invoiceId: string;
  studentId: string;
  channel: string;
};

type DispatchLog = {
  id: string;
  status?: string | null;
  acquired: boolean;
};

async function claimReminderDispatch(
  prisma: PrismaService,
  input: DispatchClaimInput,
): Promise<DispatchLog> {
  return withNaturalKeyLock(
    prisma,
    'fee-reminder-delivery',
    [input.tenantId, input.invoiceId, input.studentId, input.channel],
    (tx) => claimReminderDispatchLocked(tx, input),
  );
}

async function claimReminderDispatchLocked(
  prisma: Prisma.TransactionClient,
  input: DispatchClaimInput,
): Promise<DispatchLog> {
  if (input.claimId) {
    const replay = await prisma.fee_reminder_logs.findFirst({
      where: { id: input.claimId, tenant_id: input.tenantId },
      select: { id: true, status: true },
    });
    if (replay) return { ...replay, acquired: false };
  }

  const naturalWhere = {
    tenant_id: input.tenantId,
    invoice_id: input.invoiceId,
    student_id: input.studentId,
    channel: input.channel,
  };
  const queued = await prisma.fee_reminder_logs.findFirst({
    where: { ...naturalWhere, status: 'queued' },
    orderBy: { created_at: 'desc' },
    select: { id: true, status: true },
  });
  if (queued) return { ...queued, acquired: false };

  try {
    const created = await prisma.fee_reminder_logs.create({
      data: {
        ...(input.claimId ? { id: input.claimId } : {}),
        tenant_id: input.tenantId,
        invoice_id: input.invoiceId,
        student_id: input.studentId,
        channel: input.channel,
        status: 'queued',
        sent_at: null,
      },
    });
    return { ...created, acquired: true };
  } catch (error) {
    // The primary key serializes one request key; the partial natural-key
    // index serializes unkeyed/differently-keyed in-flight sends. Only the
    // INSERT winner receives acquired:true and may perform provider I/O.
    if ((error as { code?: unknown })?.code === 'P2002') {
      const exact = input.claimId
        ? await prisma.fee_reminder_logs.findFirst({
            where: { id: input.claimId, tenant_id: input.tenantId },
            select: { id: true, status: true },
          })
        : null;
      const winner =
        exact ??
        (await prisma.fee_reminder_logs.findFirst({
          where: naturalWhere,
          orderBy: { created_at: 'desc' },
          select: { id: true, status: true },
        }));
      if (winner) return { ...winner, acquired: false };
    }
    throw error;
  }
}

function reminderDispatchId(input: {
  requestIdempotencyKey: string;
  tenantId: string;
  invoiceId: string;
  channel: string;
  recipients: string[];
}): string {
  const hex = createHash('sha256')
    .update(
      JSON.stringify([
        'brightpath-invoice-reminder-v1',
        input.requestIdempotencyKey.trim(),
        input.tenantId,
        input.invoiceId,
        input.channel,
        [...input.recipients].sort(),
      ]),
    )
    .digest('hex');
  // A deterministic RFC-4122-shaped UUID can be stored in the existing UUID
  // primary key without a schema change. Version/variant bits are fixed.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
