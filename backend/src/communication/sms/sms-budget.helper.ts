import type { PrismaService } from '../../prisma/prisma.service';
import { measureSmsSegments } from './sms-segmentation.helper';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-DISCLOSURE-AC-001, BP-COMMS-SMS-BUDGET-001).
 *
 * The per-tenant SMS budget is a versioned policy value with no default. It holds
 * three limits, each refused independently: UTF-8 bytes per message, encoded
 * segments per message, and segments admitted inside the version's own explicit
 * period [period_start, period_end). The spec gives no period length, so none is
 * assumed here. Every tenant-scoped send is checked against the latest version
 * whose period covers the server clock, before any reservation or provider effect.
 * The refusal codes are registered here and are the only values a caller can
 * receive for a budget refusal.
 */
export const SMS_BUDGET_NOT_CONFIGURED = 'SMS_BUDGET_NOT_CONFIGURED';
export const SMS_BUDGET_EXCEEDED = 'SMS_BUDGET_EXCEEDED';
export const SMS_BUDGET_UNAVAILABLE = 'SMS_BUDGET_UNAVAILABLE';

export type SmsBudgetRefusal =
  | typeof SMS_BUDGET_NOT_CONFIGURED
  | typeof SMS_BUDGET_EXCEEDED
  | typeof SMS_BUDGET_UNAVAILABLE;

export type SmsBudgetClient = Pick<
  PrismaService,
  | 'communication_sms_budget_policies'
  | 'communication_provider_acceptances'
  | 'comm_outbox'
>;

/**
 * Outbox states that still hold a segment reservation (FR-023). Accepted rows are
 * counted through their provider-acceptance record; suppressed and failed rows have
 * released their reservation.
 */
export const SMS_RESERVING_STATES = [
  'queued',
  'leased',
  'dispatching',
  'indeterminate',
];

export interface SmsBudgetPolicy {
  version: number;
  max_bytes_per_message: number;
  max_segments_per_message: number;
  period_segment_allowance: number;
  period_start: Date;
  period_end: Date;
}

/**
 * The latest budget version whose explicit period covers `now`, or null when no
 * version covers it. Fails closed in the caller: a null result refuses the send.
 */
export async function findActiveSmsBudget(
  prisma: SmsBudgetClient,
  tenantId: string,
  now: Date = new Date(),
): Promise<SmsBudgetPolicy | null> {
  const policy = await prisma.communication_sms_budget_policies.findFirst({
    where: {
      tenant_id: tenantId,
      period_start: { lte: now },
      period_end: { gt: now },
    },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      max_bytes_per_message: true,
      max_segments_per_message: true,
      period_segment_allowance: true,
      period_start: true,
      period_end: true,
    },
  });
  if (!policy) return null;
  // Defence in depth: the row must cover the clock even if the store returned it.
  if (!(policy.period_start <= now && now < policy.period_end)) return null;
  return policy;
}

/** Segments the provider accepted for the tenant inside the policy's own period. */
export async function segmentsAcceptedInPeriod(
  prisma: SmsBudgetClient,
  tenantId: string,
  policy: Pick<SmsBudgetPolicy, 'period_start' | 'period_end'>,
): Promise<number> {
  const accepted = await prisma.communication_provider_acceptances.aggregate({
    where: {
      tenant_id: tenantId,
      channel: 'sms',
      accepted_at: { gte: policy.period_start, lt: policy.period_end },
    },
    _sum: { segments: true },
  });
  return accepted._sum.segments ?? 0;
}

/**
 * Segments already accepted for the tenant inside the policy's own period, plus the
 * segments reserved by outbox rows that have not reached a terminal state. The
 * reservations are read first: a row's acceptance commits before it leaves
 * 'dispatching', so a row that settles between the two reads is counted twice, never
 * missed.
 */
export async function segmentsUsedInPeriod(
  prisma: SmsBudgetClient,
  tenantId: string,
  policy: Pick<SmsBudgetPolicy, 'period_start' | 'period_end'>,
): Promise<number> {
  const reserved = await prisma.comm_outbox.aggregate({
    where: {
      tenant_id: tenantId,
      channel: 'sms',
      state: { in: SMS_RESERVING_STATES },
      created_at: { gte: policy.period_start, lt: policy.period_end },
    },
    _sum: { reserved_segments: true },
  });
  const accepted = await segmentsAcceptedInPeriod(prisma, tenantId, policy);
  return accepted + (reserved._sum.reserved_segments ?? 0);
}

/**
 * Pure budget decision for one body sent to `recipientCount` recipients given the
 * segments already used or reserved. Each of the three limits refuses independently.
 */
export function evaluateSmsBudget(
  policy: Pick<
    SmsBudgetPolicy,
    | 'max_bytes_per_message'
    | 'max_segments_per_message'
    | 'period_segment_allowance'
  >,
  body: string,
  recipientCount: number,
  used: number,
): typeof SMS_BUDGET_EXCEEDED | undefined {
  const perMessageSegments = measureSmsSegments(body).segments;
  if (Buffer.byteLength(body, 'utf8') > policy.max_bytes_per_message) {
    return SMS_BUDGET_EXCEEDED;
  }
  if (perMessageSegments > policy.max_segments_per_message) {
    return SMS_BUDGET_EXCEEDED;
  }
  if (
    used + perMessageSegments * recipientCount >
    policy.period_segment_allowance
  ) {
    return SMS_BUDGET_EXCEEDED;
  }
  return undefined;
}

/**
 * Fail-closed budget check. Returns the refusal code, or undefined when the send
 * fits the latest approved budget covering `now`. A lookup failure refuses; it
 * never admits.
 */
export async function checkSmsBudget(
  prisma: SmsBudgetClient,
  tenantId: string,
  body: string,
  recipientCount: number,
  now: Date = new Date(),
): Promise<SmsBudgetRefusal | undefined> {
  let policy: SmsBudgetPolicy | null;
  let used: number;
  try {
    policy = await findActiveSmsBudget(prisma, tenantId, now);
    if (!policy) return SMS_BUDGET_NOT_CONFIGURED;
    used = await segmentsUsedInPeriod(prisma, tenantId, policy);
  } catch {
    return SMS_BUDGET_UNAVAILABLE;
  }
  return evaluateSmsBudget(policy, body, recipientCount, used);
}
