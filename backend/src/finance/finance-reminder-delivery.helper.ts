import {
  GUARDIAN_PAUSED_REASON,
  withholdDelivery,
  heldContacts,
} from '../identity/guardian-hold-recipient.helper';
import { createHash } from 'crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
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
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { Prisma } from '@prisma/client';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { financeRelationIntegrityFailure } from './finance-relation-integrity-preflight.helper';
import { usageCounterBigInt } from './usage-counter-value.helper';
import {
  type EmailEffectBoundary,
  type EmailEffectContext,
  type EmailEffectStore,
  EMAIL_EFFECT_ERRORS,
  deliverEmailThroughEffectBoundary,
} from '../communication/email/email-effect-delivery.helper';
import { edgeInvocationAdmitted } from '../common/edge-function-registry.helper';
import { refuseFirstReleaseEdgeOperation } from '../common/first-release-edge-refusal.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

const PAYABLE_REMINDER_STATUSES = new Set<string>(OUTSTANDING_INVOICE_STATUSES);

/**
 * Outcome of an actual fee-reminder delivery attempt.
 *
 * `sent`    — the email effect boundary or the trusted phone relay reported
 *             provider acceptance (email stays INDETERMINATE until reconciled).
 * `queued`  — accepted for a channel delivered elsewhere (`sms`, `whatsapp`,
 *             or `in_app`) when no trusted relay was supplied here.
 * `failed`  — an attempted local or relayed delivery could not be performed.
 */
export type ReminderDeliveryOutcome = {
  status: 'sent' | 'queued' | 'failed';
  message?: string;
};

export interface ReminderPayload {
  withholdPhones?: (addresses: string[]) => Promise<boolean>;
  channel: string;
  emails?: string[];
  phones?: string[];
  tenantId?: string;
  invoiceId?: string;
  dispatchId?: string;
  subject?: string;
  message?: string;
  relay?: Pick<SupabaseClient, 'functions'>;
  /**
   * BPB-API-REPLAY FR-006 / FR-007: an email reminder is initiated only
   * through the reserve-first effect boundary. Absent => nothing is sent.
   */
  emailEffect?: ReminderEmailEffect;
}

export interface ReminderEmailEffect {
  readonly boundary: EmailEffectBoundary;
  readonly store: EmailEffectStore;
  readonly context: EmailEffectContext;
}

/** Caller-supplied effect authority: the boundary and the acting user. */
export interface InvoiceReminderEffectActor {
  readonly boundary: EmailEffectBoundary;
  readonly actorId: string;
}

type ReminderContacts = { emails: string[]; phones: string[] };
type ReminderReadClient = PrismaService | Prisma.TransactionClient;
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
  prisma: ReminderReadClient,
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
 * Email is initiated only through the BPB-API-REPLAY effect boundary (reserve
 * headroom + audit fact, effect-time recheck). SMS and WhatsApp use their service-role-only edge
 * relays from this trusted backend; no browser JWT or client-selected recipient
 * reaches those arbitrary-content provider endpoints.
 */
export async function deliverInvoiceReminder(
  payload: ReminderPayload,
): Promise<ReminderDeliveryOutcome> {
  if (payload.channel === 'sms' || payload.channel === 'whatsapp') {
    refuseFirstReleaseEdgeOperation();
  }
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

  if (!payload.emailEffect) {
    // FAIL-CLOSED (FR-006): without a tenant/school/actor/intent reservation
    // there is no audit fact or effect-time recheck, so nothing is sent.
    return { status: 'failed', message: 'Email delivery is not available' };
  }
  const result = await deliverEmailThroughEffectBoundary(
    payload.emailEffect.boundary,
    payload.emailEffect.store,
    payload.emailEffect.context,
    {
      from:
        process.env.MAIL_FROM ??
        process.env.EMAIL_FROM ??
        'no-reply@brightpath.africa',
      to: recipients,
      subject: payload.subject ?? 'Payment reminder',
      text: payload.message ?? 'You have an outstanding fee invoice.',
    },
  );
  if (result.success) return { status: 'sent' };
  if (result.error === EMAIL_EFFECT_ERRORS.indeterminate) {
    // Possibly sent: keep the claim queued; only reconciliation may resolve
    // it, and a retry replays this claim instead of sending again.
    return {
      status: 'queued',
      message: 'Delivery outcome is pending reconciliation',
    };
  }
  return {
    status: 'failed',
    message:
      result.error === EMAIL_EFFECT_ERRORS.denied
        ? 'Email delivery is not authorized for this school'
        : 'Reminder delivery failed',
  };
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
  // Feature 73 FR-011: every relayed function must be a RETAINED,
  // backend-callable registration. An unadmitted one fails the whole
  // dispatch closed before any provider I/O; the 'failed' outcome is what
  // the durable fee_reminder_logs claim retains (never reported as sent).
  if (
    !bodies.every(({ functionName }) =>
      edgeInvocationAdmitted(functionName, 'backend'),
    )
  ) {
    return { status: 'failed', message: 'Messaging relay not admitted' };
  }
  const attempts = await Promise.all(
    bodies.map(async ({ functionName, body, recipientIdentity }) => {
      try {
        const recipientKey = createHash('sha256')
          .update(recipientIdentity)
          .digest('hex')
          .slice(0, 24);
        const targets =
          payload.channel === 'sms' ? [recipientIdentity] : phones;
        if (await payload.withholdPhones?.(targets)) return false;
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
  prisma: ReminderReadClient,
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
  // Feature 21 P3-34: a held person's address typed on the learner is not used.
  const held = await heldContacts(prisma, tenantId, studentId);
  const phones =
    directPhones.length > 0 ? directPhones : guardianContacts.phones;
  const emails =
    directEmails.length > 0 ? directEmails : guardianContacts.emails;
  // Staff see in the audit log that an address was left out, and why.
  const withheld = [...phones.filter(held.phone), ...emails.filter(held.email)];
  if (withheld.length) {
    await prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        action: 'finance.reminder_contact_withheld',
        resource_type: 'student',
        resource_id: studentId,
        status: 'success',
        changes: { reason: GUARDIAN_PAUSED_REASON, count: withheld.length },
      },
    });
  }
  return {
    contacts: {
      // Guardian contacts are fallbacks. A student profile that already has a
      // channel address must behave exactly as before and receive one reminder,
      // rather than unexpectedly fanning out to every linked guardian.
      phones: phones.filter((value) => !held.phone(value)),
      emails: emails.filter((value) => !held.email(value)),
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
  effectActor?: InvoiceReminderEffectActor,
) {
  const channel = dto.channel ?? 'email';
  if (channel === 'sms' || channel === 'whatsapp') {
    refuseFirstReleaseEdgeOperation();
  }
  const claimed = await claimReminderDispatch(prisma, {
    requestIdempotencyKey,
    tenantId,
    invoiceId,
    channel,
    requestedSubject: dto.subject,
    requestedMessage: dto.message,
    actorScope,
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
  const claimedOutstanding = claimed.balance ?? '0.00';
  // A hold placed after the claim counts too: ask again right before sending.
  const withheld = (addresses: string[]) =>
    withholdDelivery(
      prisma,
      tenantId,
      claimed.studentId ?? null,
      addresses,
      log.id,
    );
  const recipients: string[] = [];
  const contacts = channel === 'email' ? claimed.emails : claimed.phones;
  for (const address of contacts ?? []) {
    if (!(await withheld([address]))) recipients.push(address);
  }
  const outcome = await deliverInvoiceReminder({
    channel,
    emails: channel === 'email' ? recipients : [],
    phones: channel === 'email' ? [] : recipients,
    withholdPhones: withheld,
    tenantId,
    invoiceId,
    dispatchId: log.id,
    relay,
    emailEffect: reminderEmailEffect(prisma, tenantId, log, effectActor),
    subject: claimed.subject ?? dto.subject ?? 'Invoice payment reminder',
    message:
      claimed.message ??
      dto.message ??
      `You have an outstanding invoice balance of ${claimed.currency ?? 'KES'} ${claimedOutstanding}.`,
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
  requestIdempotencyKey?: string;
  tenantId: string;
  invoiceId: string;
  channel: string;
  requestedSubject?: string;
  requestedMessage?: string;
  actorScope?: ActorOrganizationScope;
};

type ResolvedDispatchInput = DispatchClaimInput & {
  studentId: string;
  recipients: string[];
  studentName: string;
};

type DispatchLog = {
  id: string;
  status?: string | null;
  acquired: boolean;
  /** The invoice's learner; the hold check before sending is about them. */
  studentId?: string;
  /** The invoice's school; the email effect is scoped to it. */
  organizationId?: string | null;
  balance?: string;
  currency?: string | null;
  subject?: string;
  message?: string;
  emails?: string[];
  phones?: string[];
};

type ReminderClaimEnvelope = {
  __invoiceReminderClaimVersion: 2;
  effectFingerprint: string;
  dispatchId: string;
};

async function claimReminderDispatch(
  prisma: PrismaService,
  input: DispatchClaimInput,
): Promise<DispatchLog> {
  return withNaturalKeyLock(
    prisma,
    'fee-reminder-delivery',
    [input.tenantId, input.invoiceId, input.channel],
    (tx) => claimReminderDispatchLocked(tx, input),
  );
}

async function lockReminderContactRows(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<
    Array<{ tenants: unknown; poisoned_contacts: boolean }>
  >(Prisma.sql`
    WITH locked_tenant AS MATERIALIZED (
      SELECT tenant.id FROM tenants tenant
      WHERE tenant.id = ${tenantId}::uuid
      FOR UPDATE OF tenant
    ),
    locked_links AS MATERIALIZED (
      SELECT link.id, link.tenant_id, link.guardian_id
      FROM student_guardians link
      WHERE link.student_id = ${studentId}::uuid
      FOR UPDATE OF link
    ),
    locked_guardians AS MATERIALIZED (
      SELECT guardian.id, guardian.tenant_id, guardian.user_id
      FROM guardians guardian
      JOIN locked_links link ON link.guardian_id = guardian.id
      FOR UPDATE OF guardian
    ),
    locked_guardian_profiles AS MATERIALIZED (
      SELECT profile.id, profile.tenant_id
      FROM profiles profile
      JOIN locked_guardians guardian ON guardian.user_id = profile.id
      FOR UPDATE OF profile
    )
    SELECT
      (SELECT count(*) FROM locked_tenant) AS tenants,
      EXISTS (
        SELECT 1 FROM locked_links link
        LEFT JOIN locked_guardians guardian ON guardian.id = link.guardian_id
        LEFT JOIN locked_guardian_profiles profile
          ON profile.id = guardian.user_id
        WHERE link.tenant_id IS DISTINCT FROM ${tenantId}::uuid
          OR guardian.id IS NULL
          OR guardian.tenant_id IS DISTINCT FROM ${tenantId}::uuid
          OR (
            guardian.user_id IS NOT NULL
            AND (
              profile.id IS NULL
              OR profile.tenant_id IS DISTINCT FROM ${tenantId}::uuid
            )
          )
      ) AS poisoned_contacts
  `);
  if (usageCounterBigInt(rows[0]?.tenants ?? 0n) !== 1n) {
    throw new NotFoundException('Invoice not found');
  }
  if (rows[0]?.poisoned_contacts) {
    financeRelationIntegrityFailure('Invoice reminder contacts');
  }
}

async function claimReminderDispatchLocked(
  prisma: Prisma.TransactionClient,
  input: DispatchClaimInput,
): Promise<DispatchLog> {
  await lockAndAssertInvoiceRelations(prisma, {
    tenantId: input.tenantId,
    invoiceId: input.invoiceId,
    context: 'Invoice reminder dispatch',
    actorScope: input.actorScope,
  });
  const requestClaimKey = input.requestIdempotencyKey
    ? reminderRequestClaimKey(input)
    : undefined;
  if (requestClaimKey) {
    // Channel is mutable request content, so the outer delivery lock alone is
    // insufficient: email and SMS contenders with one client key would take
    // different locks. Serialize the durable key binding before inspecting it.
    await prisma.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${requestClaimKey}, 0))`,
    );
  }

  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      status: string | null;
      student_id: string;
      invoice_number: string;
      total_amount: Prisma.Decimal;
      amount_paid: Prisma.Decimal | null;
      currency: string | null;
      organization_id: string | null;
    }>
  >(Prisma.sql`
    SELECT id, student_id, status, invoice_number, total_amount, amount_paid, currency,
      organization_id
    FROM public.invoices
    WHERE id = ${input.invoiceId}::uuid
      AND tenant_id = ${input.tenantId}::uuid
      AND deleted_at IS NULL
    FOR UPDATE
  `);
  const invoice = rows[0]
    ? (
        await projectInvoiceLedgerMoney(
          prisma,
          input.tenantId,
          [{ ...rows[0], status: rows[0].status ?? '' }],
          input.actorScope,
        )
      )[0]
    : undefined;
  const payable = invoice
    ? PAYABLE_REMINDER_STATUSES.has((invoice.status ?? '').toLowerCase())
    : false;
  const balance = invoice
    ? new Prisma.Decimal(invoice.total_amount ?? 0)
        .minus(invoice.amount_paid ?? 0)
        .toDecimalPlaces(2)
    : new Prisma.Decimal(0);
  if (!invoice || !payable || !balance.isPositive()) {
    throw new ConflictException(
      'Only a payable invoice with a positive exact balance can receive a reminder',
    );
  }

  await lockReminderContactRows(prisma, input.tenantId, invoice.student_id);
  const { contacts, studentName } = await resolveInvoiceReminderContacts(
    prisma,
    input.tenantId,
    invoice.student_id,
  );
  const recipients =
    input.channel === 'email' ? contacts.emails : contacts.phones;
  const resolved: ResolvedDispatchInput = {
    ...input,
    studentId: invoice.student_id,
    recipients,
    studentName,
  };
  const balanceText = balance.toFixed(2);
  const currency = invoice.currency ?? 'KES';
  const subject =
    input.requestedSubject ?? `Reminder: Invoice ${invoice.invoice_number}`;
  const message =
    input.requestedMessage ??
    `Reminder: Invoice ${invoice.invoice_number} for ${studentName} has an outstanding balance of ${currency} ${balanceText}.`;
  // INV-CONC-008: a reminder retry may replay only this finalized effect.
  const effectFingerprint = idempotencyFingerprint(
    'brightpath-invoice-reminder-effect-v2',
    {
      tenantId: input.tenantId,
      invoiceId: input.invoiceId,
      studentId: resolved.studentId,
      channel: input.channel,
      recipients: [...resolved.recipients].sort(),
      // Bind the finalized provider-visible effect, not the ingredients that
      // happened to render it. Locked balance/currency/name/invoice number are
      // already represented when defaults use them; fully custom content must
      // not become non-replayable when an irrelevant source field changes.
      subject,
      message,
    },
  );
  const claimId = input.requestIdempotencyKey
    ? reminderDispatchId({
        requestIdempotencyKey: input.requestIdempotencyKey,
        tenantId: input.tenantId,
        invoiceId: input.invoiceId,
        effectFingerprint,
      })
    : undefined;

  if (requestClaimKey) {
    const binding = await prisma.idempotency_keys.findFirst({
      where: { key: requestClaimKey, tenant_id: input.tenantId },
      select: { response: true },
    });
    if (binding) {
      const envelope =
        binding.response as Partial<ReminderClaimEnvelope> | null;
      if (
        envelope?.__invoiceReminderClaimVersion !== 2 ||
        !envelope.effectFingerprint ||
        !envelope.dispatchId
      ) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
          message: 'The prior reminder claim cannot be safely replayed.',
        });
      }
      if (envelope.effectFingerprint !== effectFingerprint) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          message:
            'This idempotency key is already bound to different reminder content.',
        });
      }
      const replay = await prisma.fee_reminder_logs.findFirst({
        where: { id: envelope.dispatchId, tenant_id: input.tenantId },
        select: { id: true, status: true },
      });
      if (replay) return { ...replay, acquired: false };
      throw new ConflictException({
        code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
        message: 'The prior reminder claim has no durable delivery record.',
      });
    }

    // Pre-v2 deterministic rows cannot prove which custom/default content was
    // sent. See the row and fail closed instead of minting a new effect ID.
    const legacy = await prisma.fee_reminder_logs.findFirst({
      where: {
        id: legacyReminderDispatchId(resolved),
        tenant_id: input.tenantId,
      },
      select: { id: true, status: true },
    });
    if (legacy) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
        message: 'The prior reminder claim cannot be safely replayed.',
      });
    }
    const exact = await prisma.fee_reminder_logs.findFirst({
      where: { id: claimId, tenant_id: input.tenantId },
      select: { id: true, status: true },
    });
    if (exact) return { ...exact, acquired: false };
  }

  const naturalWhere = {
    tenant_id: input.tenantId,
    invoice_id: input.invoiceId,
    student_id: resolved.studentId,
    channel: input.channel,
  };
  const queued = await prisma.fee_reminder_logs.findFirst({
    where: { ...naturalWhere, status: 'queued' },
    orderBy: { created_at: 'desc' },
    select: { id: true, status: true },
  });
  if (queued) {
    // The natural key proves only that some delivery is in flight, not that it
    // has the same recipients or rendered content. Never acknowledge a
    // different/unbound intent as the queued effect.
    throw reminderInProgress();
  }

  try {
    if (requestClaimKey && claimId) {
      await prisma.idempotency_keys.create({
        data: {
          key: requestClaimKey,
          tenant_id: input.tenantId,
          method: 'POST',
          path: `/finance/invoices/${input.invoiceId}/reminder`,
          response: {
            __invoiceReminderClaimVersion: 2,
            effectFingerprint,
            dispatchId: claimId,
          },
          status_code: 200,
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    }
    const created = await prisma.fee_reminder_logs.create({
      data: {
        ...(claimId ? { id: claimId } : {}),
        tenant_id: input.tenantId,
        invoice_id: input.invoiceId,
        student_id: resolved.studentId,
        channel: input.channel,
        status: 'queued',
        sent_at: null,
      },
    });
    return {
      ...created,
      acquired: true,
      organizationId: invoice.organization_id,
      balance: balanceText,
      currency,
      subject,
      message,
      studentId: resolved.studentId,
      emails: contacts.emails,
      phones: contacts.phones,
    };
  } catch (error) {
    // A unique violation inside PostgreSQL aborts this transaction, so a
    // read-back here cannot safely establish replay equality. The caller did
    // not acquire the effect and receives an explicit conflict; exact keyed
    // replays were already resolved through their durable binding above.
    if ((error as { code?: unknown })?.code === 'P2002') {
      throw reminderInProgress();
    }
    throw error;
  }
}

/**
 * BPB-API-REPLAY FR-006: the email effect of one reminder dispatch. The durable
 * dispatch claim id is the intent id, so a retry of the same dispatch can only
 * reconcile its one effect. No school, actor or boundary => no effect context,
 * and the email branch then sends nothing (deny by default).
 */
function reminderEmailEffect(
  prisma: PrismaService,
  tenantId: string,
  log: DispatchLog,
  effectActor?: InvoiceReminderEffectActor,
): ReminderEmailEffect | undefined {
  if (!effectActor || !log.organizationId) return undefined;
  return {
    boundary: effectActor.boundary,
    store: prisma,
    context: {
      scope: {
        tenantId,
        organizationId: log.organizationId,
        actorId: effectActor.actorId,
      },
      intentId: log.id,
      reminderLearner: log.studentId,
    },
  };
}

function reminderInProgress(): ConflictException {
  return new ConflictException({
    code: 'REMINDER_DELIVERY_ALREADY_IN_PROGRESS',
    message:
      'A reminder for this invoice and channel is already being processed.',
  });
}

function reminderDispatchId(input: {
  requestIdempotencyKey: string;
  tenantId: string;
  invoiceId: string;
  effectFingerprint: string;
}): string {
  const hex = createHash('sha256')
    .update(
      JSON.stringify([
        'brightpath-invoice-reminder-v2',
        input.requestIdempotencyKey.trim(),
        input.tenantId,
        input.invoiceId,
        input.effectFingerprint,
      ]),
    )
    .digest('hex');
  // A deterministic RFC-4122-shaped UUID can be stored in the existing UUID
  // primary key without a schema change. Version/variant bits are fixed.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function reminderRequestClaimKey(input: DispatchClaimInput): string {
  return `invoice-reminder:v2:${idempotencyFingerprint(
    'brightpath-invoice-reminder-request-key-v2',
    {
      tenantId: input.tenantId,
      invoiceId: input.invoiceId,
      requestIdempotencyKey: input.requestIdempotencyKey?.trim(),
    },
  )}`;
}

function legacyReminderDispatchId(input: ResolvedDispatchInput): string {
  const hex = createHash('sha256')
    .update(
      JSON.stringify([
        'brightpath-invoice-reminder-v1',
        input.requestIdempotencyKey?.trim(),
        input.tenantId,
        input.invoiceId,
        input.channel,
        [...input.recipients].sort(),
      ]),
    )
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
