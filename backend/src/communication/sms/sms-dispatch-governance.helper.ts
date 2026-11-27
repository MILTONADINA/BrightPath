import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { tenantLocalMonthInstantBounds } from '../../common/tenant-timezone.util';
import { claimCommDailySlot } from '../comm-send-governance.helper';
import { checkSmsBudget, type SmsBudgetClient } from './sms-budget.helper';

/** The paid feature and authoritative usage meter for every SMS effect. */
export const SMS_FEATURE_KEY = 'sms_notifications';
export const SMS_USAGE_COUNTER = 'sms_sent';
export const SMS_SYSTEM_DAILY_LIMIT = 1000;
type SmsDispatchGovernanceClient = Pick<
  PrismaService,
  | '$queryRaw'
  | 'tenants'
  | 'communication_sms_budget_policies'
  | 'communication_provider_acceptances'
  | 'comm_outbox'
>;

/**
 * Context carried from the route or durable queue job to the final provider
 * boundary. A queue worker must not have to infer whether a payload is a
 * single send or a broadcast from an arbitrary recipient array.
 */
export interface SmsDispatchContext {
  reservationKey: string;
  channel: 'sms';
  audience: 'send' | 'broadcast';
  actorId: string;
  actorKind: 'route' | 'system_notification' | 'otp';
  permissionVerified: boolean;
  /** Route/OTP guards set this; system aliases claim the shared slot here. */
  throttleClaimed: boolean;
}

/** Construct context only in a trusted, already-authorized producer. */
export function createSmsDispatchContext(args: {
  actorId: string;
  actorKind: SmsDispatchContext['actorKind'];
  audience: SmsDispatchContext['audience'];
  throttleClaimed?: boolean;
}): SmsDispatchContext {
  return {
    reservationKey: `${args.actorKind}:${randomUUID()}`,
    channel: 'sms',
    audience: args.audience,
    actorId: args.actorId,
    actorKind: args.actorKind,
    permissionVerified: true,
    throttleClaimed: args.throttleClaimed ?? true,
  };
}

export interface SmsDispatchReservation {
  allowed: boolean;
  entitled: boolean;
  reserved: boolean;
  limit: number | null;
  reason?:
    | 'SMS_NOT_ENTITLED'
    | 'SMS_QUOTA_EXCEEDED'
    | 'SMS_POLICY_NOT_VERIFIED'
    | 'SMS_AUDIENCE_MISMATCH'
    | 'SMS_THROTTLED'
    | 'SMS_GOVERNANCE_UNAVAILABLE';
}

export interface SmsDispatchAuthorization {
  governed: boolean;
  error?: string;
}

/**
 * Enforce that production provider calls are classified and pre-authorized.
 * Development simulation and tests intentionally retain their existing path.
 *
 * features/feature-09 FR-023 / FR-017: `budgetClient` is the transaction that holds
 * the tenant's budget row FOR UPDATE (sms-budget-lock.helper.ts), so the budget
 * check reads under the same lock the outbox enqueue takes. The plan-usage
 * reservation stays on `prisma` (autocommit), so it survives a lock-transaction
 * rollback after a provider effect.
 */
export async function authorizeSmsDispatch(
  prisma: SmsDispatchGovernanceClient,
  tenantId: string | undefined,
  recipientCount: number,
  context: SmsDispatchContext | undefined,
  requireContext: boolean,
  body = '',
  budgetClient: SmsBudgetClient = prisma,
): Promise<SmsDispatchAuthorization> {
  // A governed provider call needs both a tenant to reserve against and a
  // context naming the actor; either missing is refused before the provider.
  if (requireContext && (!context || !tenantId)) {
    return { governed: false, error: 'SMS_GOVERNANCE_CONTEXT_REQUIRED' };
  }
  // FR-017: a tenant's send must fit its approved segment budget. A missing
  // budget refuses (fail closed) before any reservation is consumed.
  if (tenantId) {
    const budgetRefusal = await checkSmsBudget(
      budgetClient,
      tenantId,
      body,
      recipientCount,
    );
    if (budgetRefusal) return { governed: false, error: budgetRefusal };
  }
  if (!tenantId || !context) return { governed: false };

  const reservation = await reserveSmsDispatch(
    prisma,
    tenantId,
    recipientCount,
    context,
  );
  return reservation.allowed
    ? { governed: true }
    : {
        governed: true,
        error: reservation.reason ?? 'SMS_DISPATCH_NOT_ALLOWED',
      };
}

/**
 * Atomically authorize and reserve the exact recipient count before the SMS
 * provider is contacted.
 *
 * `usage_counters` is the durable reservation ledger. The guarded upsert is
 * serialized by its `(tenant_id, counter_key, period_start)` unique key, so
 * concurrent queue workers cannot both consume the final plan units. A
 * reservation is intentionally retained when the provider outcome is
 * indeterminate; that is safer than releasing capacity and sending a second
 * paid message on replay. The job queue's dispatching marker supplies the
 * corresponding at-most-once effect boundary for queued sends.
 */
export async function reserveSmsDispatch(
  prisma: SmsDispatchGovernanceClient,
  tenantId: string,
  recipientCount: number,
  context: SmsDispatchContext,
): Promise<SmsDispatchReservation> {
  if (!tenantId || !Number.isInteger(recipientCount) || recipientCount <= 0) {
    return {
      allowed: false,
      entitled: false,
      reserved: false,
      limit: null,
      reason: 'SMS_QUOTA_EXCEEDED',
    };
  }
  if (
    !context.reservationKey.trim() ||
    !context.actorId.trim() ||
    context.channel !== 'sms' ||
    context.permissionVerified !== true ||
    !context.actorKind ||
    !context.audience
  ) {
    return {
      allowed: false,
      entitled: false,
      reserved: false,
      limit: null,
      reason: 'SMS_POLICY_NOT_VERIFIED',
    };
  }
  if (recipientCount > 1 && context.audience !== 'broadcast') {
    return {
      allowed: false,
      entitled: false,
      reserved: false,
      limit: null,
      reason: 'SMS_AUDIENCE_MISMATCH',
    };
  }
  if (!context.throttleClaimed) {
    try {
      const claimed = await claimCommDailySlot(prisma, {
        tenantId,
        userId: context.actorId,
        channel: context.channel,
        limit: SMS_SYSTEM_DAILY_LIMIT,
        slotCount: recipientCount,
      });
      if (!claimed) {
        return {
          allowed: false,
          entitled: false,
          reserved: false,
          limit: null,
          reason: 'SMS_THROTTLED',
        };
      }
    } catch {
      return {
        allowed: false,
        entitled: false,
        reserved: false,
        limit: null,
        reason: 'SMS_GOVERNANCE_UNAVAILABLE',
      };
    }
  }

  const { periodStart, periodEnd } = await tenantLocalMonthInstantBounds(
    prisma,
    tenantId,
  );
  const rows = await prisma.$queryRaw<
    Array<{
      entitled: boolean;
      limit_value: number | null;
      reserved: boolean;
    }>
  >(Prisma.sql`
    WITH source AS (
      SELECT pc.features -> ${SMS_FEATURE_KEY}::text AS raw_value
        FROM public.tenant_subscription ts
        JOIN public.plan_catalog pc ON pc.id = ts.plan_id
       WHERE ts.tenant_id = ${tenantId}::uuid
         AND COALESCE(pc.is_active, true) = true
         AND (
           ts.status IN ('active', 'trial', 'trialing')
           OR (
             ts.status = 'past_due'
             AND ts.current_period_end IS NOT NULL
             AND now() <= ts.current_period_end + interval '14 days'
           )
           OR (
             ts.status = 'cancelled'
             AND ts.current_period_end IS NOT NULL
             AND ts.current_period_end > now()
           )
         )
       LIMIT 1
    ), parsed AS (
      SELECT
        CASE
          WHEN raw_value IS NULL THEN false
          WHEN jsonb_typeof(raw_value) = 'number'
            THEN (raw_value #>> '{}')::numeric > 0
          WHEN jsonb_typeof(raw_value) = 'boolean'
            THEN (raw_value #>> '{}')::boolean
          WHEN jsonb_typeof(raw_value) = 'string'
            THEN lower(trim(raw_value #>> '{}')) NOT IN
              ('', 'false', 'no', 'off', 'null')
          ELSE true
        END AS entitled,
        CASE
          WHEN jsonb_typeof(raw_value) = 'number'
            THEN floor((raw_value #>> '{}')::numeric)::int
          WHEN jsonb_typeof(raw_value) = 'string'
            AND trim(raw_value #>> '{}') ~ '^[0-9]+$'
            THEN (trim(raw_value #>> '{}'))::int
          ELSE NULL
        END AS limit_value
      FROM source
    ), reservation AS (
      INSERT INTO public.usage_counters (
        tenant_id,
        counter_key,
        count_value,
        current_value,
        period_start,
        period_end,
        created_at,
        updated_at
      )
      SELECT
        ${tenantId}::uuid,
        ${SMS_USAGE_COUNTER}::text,
        ${recipientCount},
        ${recipientCount},
        ${periodStart.toISOString()}::timestamptz,
        ${periodEnd.toISOString()}::timestamptz,
        now(),
        now()
      FROM parsed
      WHERE entitled = true
        AND (limit_value IS NULL OR limit_value >= ${recipientCount})
      ON CONFLICT (tenant_id, counter_key, period_start)
      DO UPDATE SET
        count_value = public.usage_counters.count_value + ${recipientCount},
        current_value = public.usage_counters.current_value + ${recipientCount},
        period_end = EXCLUDED.period_end,
        updated_at = now()
      WHERE (SELECT limit_value FROM parsed) IS NULL
         OR public.usage_counters.current_value + ${recipientCount} <=
            (SELECT limit_value FROM parsed)
      RETURNING true
    )
    SELECT
      COALESCE((SELECT entitled FROM parsed), false) AS entitled,
      (SELECT limit_value FROM parsed) AS limit_value,
      EXISTS(SELECT 1 FROM reservation) AS reserved
  `);
  const row = rows[0];
  const entitled = row?.entitled === true;
  const reserved = row?.reserved === true;
  return {
    allowed: entitled && reserved,
    entitled,
    reserved,
    limit: row?.limit_value ?? null,
    reason: !entitled
      ? 'SMS_NOT_ENTITLED'
      : !reserved
        ? 'SMS_QUOTA_EXCEEDED'
        : undefined,
  };
}
