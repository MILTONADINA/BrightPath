import { Prisma } from '@prisma/client';
import type { TrialSql } from '../tenancy-lifecycle/trial-lifecycle.port';

export interface CancellationTerms {
  notice_period_days: number;
  appeal_period_days: number;
  reactivation_window_days: number;
  retained_paths: string[];
  source_ref: string;
}

export interface DraftRow extends CancellationTerms {
  id: string;
  tenant_id: string;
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

export interface TenantChoiceRow {
  id: string;
  name: string;
}

const textArray = (values: string[]) =>
  Prisma.sql`ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(values)}::jsonb))`;

export async function tenantExists(
  db: TrialSql,
  tenantId: string,
): Promise<boolean> {
  const rows = await db.query<{ id: string }>(
    Prisma.sql`SELECT id FROM public.tenants WHERE id = ${tenantId}::uuid`,
  );
  return rows.length === 1;
}

/** Keyset page by name; `cursor` is the last tenant id of the page before. */
export function pageTenants(
  db: TrialSql,
  take: number,
  cursor: string | null,
): Promise<TenantChoiceRow[]> {
  const after = cursor
    ? Prisma.sql`WHERE (name, id) > (
        SELECT name, id FROM public.tenants WHERE id = ${cursor}::uuid)`
    : Prisma.empty;
  return db.query(Prisma.sql`
    SELECT id, name FROM public.tenants ${after}
    ORDER BY name, id LIMIT ${take}`);
}

export async function insertDraft(
  db: TrialSql,
  d: Omit<DraftRow, 'id' | 'created_at'>,
  now: Date,
): Promise<DraftRow | null> {
  const rows = await db.query<DraftRow>(Prisma.sql`
    INSERT INTO public.commercial_policy_drafts
      (tenant_id, notice_period_days, appeal_period_days,
       reactivation_window_days, retained_paths, source_ref, effective_from,
       valid_to, reason, drafted_by, intent_id, request_digest, created_at)
    VALUES (${d.tenant_id}::uuid, ${d.notice_period_days}::int,
      ${d.appeal_period_days}::int, ${d.reactivation_window_days}::int,
      ${textArray(d.retained_paths)}, ${d.source_ref},
      ${d.effective_from}::timestamptz, ${d.valid_to}::timestamptz, ${d.reason},
      ${d.drafted_by}::uuid, ${d.intent_id}, ${d.request_digest},
      ${now}::timestamptz)
    ON CONFLICT (tenant_id, intent_id) DO NOTHING
    RETURNING *`);
  return rows[0] ?? null;
}

export async function findDraftByIntent(
  db: TrialSql,
  tenantId: string,
  intentId: string,
): Promise<DraftRow | null> {
  const rows = await db.query<DraftRow>(Prisma.sql`
    SELECT * FROM public.commercial_policy_drafts
    WHERE tenant_id = ${tenantId}::uuid AND intent_id = ${intentId}`);
  return rows[0] ?? null;
}

/** Control-plane read by id: the stored row is where the tenant comes from. */
export async function findDraftById(
  db: TrialSql,
  draftId: string,
): Promise<DraftRow | null> {
  const rows = await db.query<DraftRow>(Prisma.sql`
    SELECT * FROM public.commercial_policy_drafts WHERE id = ${draftId}::uuid`);
  return rows[0] ?? null;
}

export async function findPublication(
  db: TrialSql,
  draft: DraftRow,
): Promise<PublicationRow | null> {
  const rows = await db.query<PublicationRow>(Prisma.sql`
    SELECT p.draft_id, p.published_by, p.intent_id, p.policy_id,
      v.version, v.valid_from AS in_force_from
    FROM public.commercial_policy_publications p
    JOIN public.tenant_cancellation_policies v
      ON v.id = p.policy_id AND v.tenant_id = p.tenant_id
    WHERE p.draft_id = ${draft.id}::uuid AND p.tenant_id = ${draft.tenant_id}::uuid`);
  return rows[0] ?? null;
}

/** Keyset page, newest first; `cursor` is the last draft id of the page before. */
export function pageDrafts(
  db: TrialSql,
  tenantId: string,
  take: number,
  cursor: string | null,
): Promise<(DraftRow & { published_at: Date | null })[]> {
  const after = cursor
    ? Prisma.sql`AND (d.created_at, d.id) < (
        SELECT created_at, id FROM public.commercial_policy_drafts
        WHERE id = ${cursor}::uuid AND tenant_id = ${tenantId}::uuid)`
    : Prisma.empty;
  return db.query(Prisma.sql`
    SELECT d.*, p.published_at
    FROM public.commercial_policy_drafts d
    LEFT JOIN public.commercial_policy_publications p
      ON p.draft_id = d.id AND p.tenant_id = d.tenant_id
    WHERE d.tenant_id = ${tenantId}::uuid ${after}
    ORDER BY d.created_at DESC, d.id DESC
    LIMIT ${take}`);
}

/** Serializes publications of one tenant until the transaction ends, so a
 * concurrent publish sees the first one and versions never collide. */
export async function lockTenant(
  db: TrialSql,
  tenantId: string,
): Promise<void> {
  await db.query(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`commercial-policy:cancellation:${tenantId}`}))::text`,
  );
}

/** Inserts the tenant's next canonical version. */
export async function insertVersion(
  db: TrialSql,
  draft: DraftRow,
  publisherId: string,
  now: Date,
  inForceFrom: Date,
): Promise<string> {
  const rows = await db.query<{ id: string }>(Prisma.sql`
    INSERT INTO public.tenant_cancellation_policies
      (tenant_id, version, notice_period_days, appeal_period_days,
       reactivation_window_days, retained_paths, source_ref, state, approved_by,
       approved_at, valid_from, valid_to)
    SELECT ${draft.tenant_id}::uuid, coalesce(max(version), 0) + 1,
      ${draft.notice_period_days}::int, ${draft.appeal_period_days}::int,
      ${draft.reactivation_window_days}::int, ${textArray(draft.retained_paths)},
      ${draft.source_ref}, 'approved', ${publisherId}::uuid, ${now}::timestamptz,
      ${inForceFrom}::timestamptz, ${draft.valid_to}::timestamptz
    FROM public.tenant_cancellation_policies
    WHERE tenant_id = ${draft.tenant_id}::uuid
    RETURNING id`);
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
  await db.query(Prisma.sql`
    INSERT INTO public.audit_logs
      (tenant_id, user_id, action, resource_type, resource_id, changes, status)
    VALUES (${draft.tenant_id}::uuid, ${publication.publisherId}::uuid,
      'COMMERCIAL_POLICY_PUBLISH', 'cancellation_policy',
      ${publication.policyId}::uuid,
      ${JSON.stringify({ draft_id: draft.id, drafted_by: draft.drafted_by })}::jsonb,
      'success')`);
}
