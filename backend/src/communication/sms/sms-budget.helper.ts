import type { PrismaService } from '../../prisma/prisma.service';
import { measureSmsSegments } from './sms-segmentation.helper';

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-DISCLOSURE-AC-001, BP-COMMS-SMS-BUDGET-001).
 *
 * The per-tenant SMS segment budget is a versioned policy value with no default.
 * Every tenant-scoped send is checked against the latest version before any
 * reservation or provider effect. The refusal codes are registered here and are
 * the only values a caller can receive for a budget refusal.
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
  'communication_sms_budget_policies'
>;

/** The latest approved budget version for a tenant, or null when none exists. */
export async function findActiveSmsBudget(
  prisma: SmsBudgetClient,
  tenantId: string,
): Promise<{ version: number; max_segments_per_send: number } | null> {
  return prisma.communication_sms_budget_policies.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { version: 'desc' },
    select: { version: true, max_segments_per_send: true },
  });
}

/**
 * Fail-closed budget check: the total segments of the body sent to every
 * recipient must fit the latest approved budget. Returns the refusal code, or
 * undefined when the send is within budget.
 */
export async function checkSmsBudget(
  prisma: SmsBudgetClient,
  tenantId: string,
  body: string,
  recipientCount: number,
): Promise<SmsBudgetRefusal | undefined> {
  let policy: Awaited<ReturnType<typeof findActiveSmsBudget>>;
  try {
    policy = await findActiveSmsBudget(prisma, tenantId);
  } catch {
    return SMS_BUDGET_UNAVAILABLE;
  }
  if (!policy) return SMS_BUDGET_NOT_CONFIGURED;
  const totalSegments = measureSmsSegments(body).segments * recipientCount;
  return totalSegments > policy.max_segments_per_send
    ? SMS_BUDGET_EXCEEDED
    : undefined;
}
