import { Prisma } from '@prisma/client';
import type { TrialSql } from '../tenancy-lifecycle/trial-lifecycle.port';
import type { CommercialPolicyFamily } from './commercial-policy.port';

export interface DraftRow {
  id: string;
  family: CommercialPolicyFamily;
  tenant_id: string | null;
  terms: Record<string, unknown>;
  effective_from: Date | string | null;
  valid_to: Date | string | null;
  reason: string;
  drafted_by: string;
  intent_id: string;
  request_digest: string;
  created_at: Date | string;
}

export interface PublicationRow {
  draft_id: string;
  published_by: string;
  intent_id: string;
  policy_id: string;
  version: number;
  in_force_from: Date | string;
}

/** The tenant predicate of every query. NULL is the platform default scope,
 * matched exactly, never a wildcard. */
const inScope = (tenantId: string | null) =>
  Prisma.sql`tenant_id IS NOT DISTINCT FROM ${tenantId}::uuid`;

export async function insertDraft(
  db: TrialSql,
  draft: Omit<DraftRow, 'id' | 'created_at'>,
  now: Date,
): Promise<DraftRow | null> {
  const rows = await db.query<DraftRow>(Prisma.sql`
    INSERT INTO public.commercial_policy_drafts
      (family, tenant_id, terms, effective_from, valid_to, reason, drafted_by,
       intent_id, request_digest, created_at)
    VALUES (${draft.family}, ${draft.tenant_id}::uuid,
      ${JSON.stringify(draft.terms)}::jsonb, ${draft.effective_from}::timestamptz,
      ${draft.valid_to}::timestamptz, ${draft.reason}, ${draft.drafted_by}::uuid,
      ${draft.intent_id}, ${draft.request_digest}, ${now}::timestamptz)
    ON CONFLICT (family, tenant_id, intent_id) DO NOTHING
    RETURNING *`);
  return rows[0] ?? null;
}

export async function findDraft(
  db: TrialSql,
  family: CommercialPolicyFamily,
  tenantId: string | null,
  by: { id: string } | { intentId: string },
): Promise<DraftRow | null> {
  const key =
    'id' in by
      ? Prisma.sql`id = ${by.id}::uuid`
      : Prisma.sql`intent_id = ${by.intentId}`;
  const rows = await db.query<DraftRow>(Prisma.sql`
    SELECT * FROM public.commercial_policy_drafts
    WHERE family = ${family} AND ${inScope(tenantId)} AND ${key}`);
  return rows[0] ?? null;
}

export async function findPublication(
  db: TrialSql,
  draft: DraftRow,
): Promise<PublicationRow | null> {
  // The draft was already read inside its family and tenant scope.
  const version =
    draft.family === 'cancellation'
      ? Prisma.sql`SELECT version, valid_from AS in_force_from
          FROM public.tenant_cancellation_policies`
      : Prisma.sql`SELECT policy_version AS version, effective_at AS in_force_from
          FROM public.subscription_policies`;
  const rows = await db.query<PublicationRow>(Prisma.sql`
    SELECT p.draft_id, p.published_by, p.intent_id, p.policy_id,
      v.version, v.in_force_from
    FROM public.commercial_policy_publications p
    CROSS JOIN LATERAL (${version} WHERE id = p.policy_id) v
    WHERE p.draft_id = ${draft.id}::uuid`);
  return rows[0] ?? null;
}

/** Keyset page, newest first; `cursor` is the last draft id of the page before. */
export function pageDrafts(
  db: TrialSql,
  family: CommercialPolicyFamily,
  tenantId: string | null,
  take: number,
  cursor: string | null,
): Promise<(DraftRow & { published_at: Date | null })[]> {
  const after = cursor
    ? Prisma.sql`AND (d.created_at, d.id) < (
        SELECT created_at, id FROM public.commercial_policy_drafts
        WHERE id = ${cursor}::uuid AND family = ${family} AND ${inScope(tenantId)})`
    : Prisma.empty;
  return db.query(Prisma.sql`
    SELECT d.*, p.published_at
    FROM public.commercial_policy_drafts d
    LEFT JOIN public.commercial_policy_publications p ON p.draft_id = d.id
    WHERE d.family = ${family} AND d.${inScope(tenantId)} ${after}
    ORDER BY d.created_at DESC, d.id DESC
    LIMIT ${take}`);
}

/** Serializes publications of one scope until the transaction ends, so a
 * concurrent publish sees the first one and versions never collide. */
export async function lockScope(
  db: TrialSql,
  family: CommercialPolicyFamily,
  tenantId: string | null,
): Promise<void> {
  await db.query(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`commercial-policy:${family}:${tenantId}`}))::text`,
  );
}

/** Inserts the next canonical version of the draft's own scope. */
export async function insertVersion(
  db: TrialSql,
  draft: DraftRow,
  publisherId: string,
  now: Date,
  inForceFrom: Date,
): Promise<string> {
  const t = draft.terms;
  const scope = inScope(draft.tenant_id);
  const insert =
    draft.family === 'cancellation'
      ? Prisma.sql`
    INSERT INTO public.tenant_cancellation_policies
      (tenant_id, version, notice_period_days, appeal_period_days,
       reactivation_window_days, retained_paths, source_ref, state, approved_by,
       approved_at, valid_from, valid_to)
    SELECT ${draft.tenant_id}::uuid, coalesce(max(version), 0) + 1,
      ${t.notice_period_days}::int, ${t.appeal_period_days}::int,
      ${t.reactivation_window_days}::int,
      ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(t.retained_paths)}::jsonb)),
      ${t.source_ref}, 'approved', ${publisherId}::uuid, ${now}::timestamptz,
      ${inForceFrom}::timestamptz, ${draft.valid_to}::timestamptz
    FROM public.tenant_cancellation_policies WHERE ${scope}
    RETURNING id`
      : Prisma.sql`
    INSERT INTO public.subscription_policies
      (tenant_id, policy_version, grace_period_hours, notice_hours,
       appeal_window_hours, skew_tolerance_seconds, outage_rule,
       allows_immediate_cancel, minimum_rights, effective_at, reason,
       supersedes, approved_by)
    SELECT ${draft.tenant_id}::uuid, coalesce(max(policy_version), 0) + 1,
      ${t.grace_period_hours}::int, ${t.notice_hours}::int,
      ${t.appeal_window_hours}::int, ${t.skew_tolerance_seconds}::int,
      ${t.outage_rule}, ${t.allows_immediate_cancel}::boolean,
      ${JSON.stringify(t.minimum_rights)}::jsonb, ${inForceFrom}::timestamptz,
      ${draft.reason},
      (SELECT id FROM public.subscription_policies WHERE ${scope}
        ORDER BY policy_version DESC LIMIT 1),
      ${publisherId}::uuid
    FROM public.subscription_policies WHERE ${scope}
    RETURNING id`;
  const rows = await db.query<{ id: string }>(insert);
  return rows[0].id;
}

export async function recordPublication(
  db: TrialSql,
  draft: DraftRow,
  publication: { publisherId: string; intentId: string; policyId: string },
  now: Date,
): Promise<void> {
  await db.query(Prisma.sql`
    INSERT INTO public.commercial_policy_publications
      (draft_id, tenant_id, drafted_by, published_by, intent_id, policy_id,
       published_at)
    VALUES (${draft.id}::uuid, ${draft.tenant_id}::uuid, ${draft.drafted_by}::uuid,
      ${publication.publisherId}::uuid, ${publication.intentId},
      ${publication.policyId}::uuid, ${now}::timestamptz)`);
  // audit_logs needs a tenant; for the platform default the publication row,
  // with its publisher and time, is the record.
  if (!draft.tenant_id) return;
  await db.query(Prisma.sql`
    INSERT INTO public.audit_logs
      (tenant_id, user_id, action, resource_type, resource_id, changes, status)
    VALUES (${draft.tenant_id}::uuid, ${publication.publisherId}::uuid,
      'COMMERCIAL_POLICY_PUBLISH', ${`${draft.family}_policy`},
      ${publication.policyId}::uuid,
      ${JSON.stringify({ draft_id: draft.id, drafted_by: draft.drafted_by })}::jsonb,
      'success')`);
}
