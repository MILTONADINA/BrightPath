import { ForbiddenException } from '@nestjs/common';

/**
 * SMS dispatch policy — makes the ADVERTISED per-tenant SMS controls real.
 *
 * A school can switch SMS off (sms_settings.is_active / the portal's
 * communication_settings channel row `is_enabled`) and cap spend
 * (`daily_limit`); both were stored and echoed back by SettingsCommsService /
 * CommunicationSettingsService but never consulted anywhere on the send path,
 * so a disabled or capped tenant kept sending without restriction.
 *
 * This guard is the enforcement point. The daily counter deliberately reuses
 * the EXISTING per-recipient log written by SmsSenderService.logSms
 * (broadcast_logs rows with broadcast_type='sms', sent_count 1 per recipient) —
 * no new state is invented, and the count is aggregated DB-side (bounded).
 *
 * Fail-open by design for unconfigured tenants: a tenant with NO sms_settings
 * row and NO communication_settings 'sms' row behaves exactly as before —
 * only an EXPLICIT `false` on either toggle disables dispatch, and only a
 * configured (non-null) daily_limit caps it.
 *
 * Wiring: `assertSmsDispatchAllowed(prisma, tenantId, recipients.length)` at
 * the top of SmsSenderService.sendSms (it already injects PrismaService, so
 * the call needs no module changes). That file is owned by the communication
 * wave — see the wave report for the pending one-call wiring.
 */

/** Minimal structural slice of PrismaService the policy reads (mock-friendly). */
export interface SmsPolicyDb {
  sms_settings: {
    findFirst(args: {
      where: { tenant_id: string };
      select: { is_active: true; daily_limit: true };
    }): Promise<{
      is_active: boolean | null;
      daily_limit: number | null;
    } | null>;
  };
  communication_settings: {
    findFirst(args: {
      where: { tenant_id: string; channel: string };
      select: { is_enabled: true; daily_limit: true };
    }): Promise<{
      is_enabled: boolean | null;
      daily_limit: number | null;
    } | null>;
  };
  broadcast_logs: {
    aggregate(args: {
      where: {
        tenant_id: string;
        broadcast_type: string;
        sent_at: { gte: Date };
      };
      _sum: { sent_count: true };
    }): Promise<{ _sum: { sent_count: number | null } }>;
  };
}

export type SmsDispatchDenialReason =
  'SMS_DISABLED_BY_SCHOOL' | 'SMS_DAILY_LIMIT_REACHED';

export interface SmsDispatchPolicy {
  allowed: boolean;
  reason: SmsDispatchDenialReason | null;
  /** Effective cap: min of the configured sms_settings / channel-row limits. */
  daily_limit: number | null;
  /** Recipients already logged as sent today (UTC day); 0 when uncapped. */
  sent_today: number;
  remaining_today: number | null;
}

/** Start of the current UTC day — broadcast_logs.sent_at is timestamptz. */
function startOfUtcDay(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/**
 * Compute the tenant's SMS dispatch policy for a prospective batch of
 * `recipientCount` messages. Explicit tenant_id in every WHERE — the backend
 * connects as service_role, so this filter IS the tenant isolation.
 */
export async function getSmsDispatchPolicy(
  db: SmsPolicyDb,
  tenantId: string,
  recipientCount: number,
): Promise<SmsDispatchPolicy> {
  const [sms, channel] = await Promise.all([
    db.sms_settings.findFirst({
      where: { tenant_id: tenantId },
      select: { is_active: true, daily_limit: true },
    }),
    db.communication_settings.findFirst({
      where: { tenant_id: tenantId, channel: 'sms' },
      select: { is_enabled: true, daily_limit: true },
    }),
  ]);

  // Only an EXPLICIT false disables; a missing row or null column means the
  // school never configured the toggle and must keep working unchanged.
  if (sms?.is_active === false || channel?.is_enabled === false) {
    return {
      allowed: false,
      reason: 'SMS_DISABLED_BY_SCHOOL',
      daily_limit: null,
      sent_today: 0,
      remaining_today: null,
    };
  }

  const limits = [sms?.daily_limit, channel?.daily_limit].filter(
    (n): n is number => typeof n === 'number',
  );
  const limit = limits.length > 0 ? Math.min(...limits) : null;
  if (limit === null) {
    // Uncapped tenant: skip the counter query entirely.
    return {
      allowed: true,
      reason: null,
      daily_limit: null,
      sent_today: 0,
      remaining_today: null,
    };
  }

  const agg = await db.broadcast_logs.aggregate({
    where: {
      tenant_id: tenantId,
      broadcast_type: 'sms',
      sent_at: { gte: startOfUtcDay() },
    },
    _sum: { sent_count: true },
  });
  const sentToday = agg._sum.sent_count ?? 0;
  const remaining = Math.max(0, limit - sentToday);
  const allowed = recipientCount <= remaining;
  return {
    allowed,
    reason: allowed ? null : 'SMS_DAILY_LIMIT_REACHED',
    daily_limit: limit,
    sent_today: sentToday,
    remaining_today: remaining,
  };
}

/**
 * Throw-on-deny wrapper for the send path. A missing tenantId (some internal
 * callers pass none) is left untouched — there is no tenant policy to apply.
 */
export async function assertSmsDispatchAllowed(
  db: SmsPolicyDb,
  tenantId: string | undefined,
  recipientCount: number,
): Promise<SmsDispatchPolicy | null> {
  if (!tenantId) return null;
  const policy = await getSmsDispatchPolicy(db, tenantId, recipientCount);
  if (!policy.allowed) {
    throw new ForbiddenException(
      policy.reason === 'SMS_DAILY_LIMIT_REACHED'
        ? `SMS_DAILY_LIMIT_REACHED: ${policy.sent_today}/${policy.daily_limit} sent today, ${policy.remaining_today} remaining, ${recipientCount} requested`
        : 'SMS_DISABLED_BY_SCHOOL: SMS sending is turned off in this school’s communication settings',
    );
  }
  return policy;
}
