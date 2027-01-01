import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';
import type { TrialAccount } from './trial-lifecycle-state.helper';
import type {
  TrialDatabasePort,
  TrialPolicy,
  TrialScope,
  TrialSql,
} from './trial-lifecycle.port';

export class PrismaTrialDatabase implements TrialDatabasePort {
  constructor(
    private readonly prisma: Pick<PrismaService, '$queryRaw' | '$transaction'>,
  ) {}
  query<T extends object>(sql: Prisma.Sql): Promise<T[]> {
    return this.prisma.$queryRaw<T[]>(sql);
  }
  transaction<T>(work: (sql: TrialSql) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) =>
      work({
        query: <R extends object>(sql: Prisma.Sql) => tx.$queryRaw<R[]>(sql),
      }),
    );
  }
}
export async function lockTrialSchool(
  db: TrialSql,
  scope: TrialScope,
): Promise<void> {
  const rows = await db.query<{ id: string }>(Prisma.sql`
    SELECT t.id FROM public.tenants t JOIN public.schools s ON s.tenant_id = t.id
    WHERE t.id = ${scope.tenantId}::uuid AND s.id = ${scope.schoolId}::uuid FOR UPDATE OF t`);
  if (rows.length !== 1) throw new Error('TRIAL_SCOPE_UNAVAILABLE');
}
const accountSelect = Prisma.sql`
    SELECT a.tenant_id AS "tenantId", a.school_id AS "schoolId", a.trial_id AS "trialId",
      a.owner_id AS "ownerId", a.owner_digest AS "ownerDigest", a.policy,
      a.sms_used AS "smsUsed", r.starts_at AS "startsAt", r.ends_at AS "endsAt",
      r.state AS "trialState", t.status AS "tenantStatus", coalesce(t.is_active, false) AS "tenantActive",
      s.status AS "subscriptionStatus", s.current_period_start AS "paidStartsAt", s.current_period_end AS "paidEndsAt"
    FROM public.school_trial_lifecycle a JOIN public.tenant_trials r ON r.id = a.trial_id AND r.tenant_id = a.tenant_id
    JOIN public.tenants t ON t.id = a.tenant_id
    LEFT JOIN public.tenant_subscription s ON s.tenant_id = a.tenant_id`;

export async function readTrialAccount(
  db: TrialSql,
  scope: TrialScope,
): Promise<TrialAccount | null> {
  const rows = await db.query<TrialAccount>(Prisma.sql`${accountSelect}
    WHERE a.tenant_id = ${scope.tenantId}::uuid AND a.school_id = ${scope.schoolId}::uuid`);
  return rows[0] ?? null;
}

/** Every self sign-up trial account. Platform read for the unattended senders;
 * it returns standing facts only and is never exposed by a route. */
export function readTrialAccounts(db: TrialSql): Promise<TrialAccount[]> {
  return db.query<TrialAccount>(accountSelect);
}
export interface TrialOffer {
  id: string;
  version: number;
  trialDays: number | null;
  amount: string | null;
  currency: string;
}
export async function readTrialOffer(
  db: TrialSql,
  scope: TrialScope,
  id: string,
  version: number,
  openingAt: Date | null = null,
): Promise<TrialOffer> {
  const rows = await db.query<TrialOffer>(Prisma.sql`
    SELECT o.id, o.version, o.trial_days AS "trialDays", o.price_amount::text AS amount, o.currency
    FROM public.commercial_offers o JOIN public.tenants t ON t.id = o.tenant_id
    WHERE o.tenant_id = ${scope.tenantId}::uuid AND o.id = ${id}::uuid AND o.version = ${version}
      AND o.state = 'approved' AND o.country_code = t.country_code AND o.currency = t.currency
      AND (${openingAt}::timestamptz IS NULL OR (o.valid_from <= ${openingAt} AND ${openingAt} < o.valid_to AND o.trial_conversion = 'none'))`);
  if (rows.length !== 1) throw new Error('TRIAL_OFFER_UNAVAILABLE');
  return rows[0];
}
export async function requireUnopenedSchool(
  db: TrialSql,
  scope: TrialScope,
): Promise<void> {
  const rows = await db.query<{ id: string }>(Prisma.sql`
    SELECT t.id FROM public.tenants t JOIN public.schools s ON s.tenant_id = t.id
    WHERE t.id = ${scope.tenantId}::uuid AND s.id = ${scope.schoolId}::uuid
      AND t.status = 'pending' AND t.is_active = true AND s.is_active = true AND s.archived_at IS NULL
      AND (SELECT count(*) FROM public.schools siblings WHERE siblings.tenant_id = t.id) = 1
      AND NOT EXISTS (SELECT 1 FROM public.tenant_subscription sub WHERE sub.tenant_id = t.id)`);
  if (rows.length !== 1) throw new Error('TRIAL_NOT_ELIGIBLE');
}
export async function insertTrialAccount(
  db: TrialSql,
  scope: TrialScope,
  owner: { subjectId: string; digest: string },
  policy: TrialPolicy,
  now: Date,
  endsAt: Date,
): Promise<void> {
  await db.query(Prisma.sql`
    WITH trial AS (
      INSERT INTO public.tenant_trials (tenant_id, offer_id, offer_version, starts_at, ends_at, conversion, state, intent_id, request_digest, started_by)
      VALUES (${scope.tenantId}::uuid, ${policy.offerId}::uuid, ${policy.offerVersion}, ${now}, ${endsAt}, 'none', 'active', ${'trial-open:' + scope.schoolId}, ${owner.digest}, ${owner.subjectId}::uuid)
      RETURNING id
    ) INSERT INTO public.school_trial_lifecycle (tenant_id, school_id, trial_id, owner_id, owner_digest, policy)
      SELECT ${scope.tenantId}::uuid, ${scope.schoolId}::uuid, trial.id, ${owner.subjectId}::uuid, ${owner.digest}, ${JSON.stringify(policy)}::jsonb FROM trial`);
  await db.query(
    Prisma.sql`UPDATE public.tenants SET status = 'active', subscription_status = 'trialing' WHERE id = ${scope.tenantId}::uuid AND status = 'pending'`,
  );
}
export async function trialAudit(
  db: TrialSql,
  scope: TrialScope,
  action: string,
  resourceId: string,
  changes: Prisma.InputJsonObject,
): Promise<void> {
  await writeLifecycleAudit(
    {
      audit_logs: {
        create: ({ data }: Prisma.audit_logsCreateArgs) =>
          db.query(Prisma.sql`INSERT INTO public.audit_logs (tenant_id, user_id, action, resource_type, resource_id, changes, status)
          VALUES (${data.tenant_id}::uuid, ${data.user_id}::uuid, ${data.action}, ${data.resource_type}, ${data.resource_id}, ${JSON.stringify(data.changes)}::jsonb, ${data.status})`),
      },
    } as unknown as Prisma.TransactionClient,
    {
      tenantId: scope.tenantId,
      actorUserId: null,
      action,
      resourceType: 'tenant_trial',
      resourceId,
      changes,
    },
  );
}
