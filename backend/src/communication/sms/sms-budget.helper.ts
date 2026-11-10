import type { PrismaService } from '../../prisma/prisma.service';
import { measureSmsSegments } from './sms-segmentation.helper';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-DISCLOSURE-AC-001, BP-COMMS-SMS-BUDGET-001).
 *
 * The per-tenant SMS budget is a versioned policy value with no default. It holds
 * three limits, each refused independently: UTF-8 bytes per message, encoded
 * segments per message, and segments admitted in a rolling 24-hour period. Every
 * tenant-scoped send is checked against the latest version before any reservation
 * or provider effect. The refusal codes are registered here and are the only
 * values a caller can receive for a budget refusal.
 */
export const SMS_BUDGET_NOT_CONFIGURED = 'SMS_BUDGET_NOT_CONFIGURED';
export const SMS_BUDGET_EXCEEDED = 'SMS_BUDGET_EXCEEDED';
export const SMS_BUDGET_UNAVAILABLE = 'SMS_BUDGET_UNAVAILABLE';

export const SMS_BUDGET_PERIOD_MS = 24 * 60 * 60 * 1000;

export type SmsBudgetRefusal =
  | typeof SMS_BUDGET_NOT_CONFIGURED
  | typeof SMS_BUDGET_EXCEEDED
  | typeof SMS_BUDGET_UNAVAILABLE;

export type SmsBudgetClient = Pick<
  PrismaService,
  'communication_sms_budget_policies' | 'communication_provider_acceptances'
>;

export interface SmsBudgetPolicy {
  version: number;
  max_bytes_per_message: number;
  max_segments_per_message: number;
  period_segment_allowance: number;
}

/** The latest approved budget version for a tenant, or null when none exists. */
export async function findActiveSmsBudget(
  prisma: SmsBudgetClient,
  tenantId: string,
): Promise<SmsBudgetPolicy | null> {
  return prisma.communication_sms_budget_policies.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      max_bytes_per_message: true,
      max_segments_per_message: true,
      period_segment_allowance: true,
    },
  });
}

/** Segments already accepted for the tenant inside the rolling period. */
async function segmentsUsedInPeriod(
  prisma: SmsBudgetClient,
  tenantId: string,
  now: Date,
): Promise<number> {
  const since = new Date(now.getTime() - SMS_BUDGET_PERIOD_MS);
  const sum = await prisma.communication_provider_acceptances.aggregate({
    where: {
      tenant_id: tenantId,
      channel: 'sms',
      accepted_at: { gte: since },
    },
    _sum: { segments: true },
  });
  return sum._sum.segments ?? 0;
}

/**
 * Fail-closed budget check. Returns the refusal code, or undefined when the send
 * fits the latest approved budget. A lookup failure refuses; it never admits.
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
    policy = await findActiveSmsBudget(prisma, tenantId);
    if (!policy) return SMS_BUDGET_NOT_CONFIGURED;
    used = await segmentsUsedInPeriod(prisma, tenantId, now);
  } catch {
    return SMS_BUDGET_UNAVAILABLE;
  }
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
