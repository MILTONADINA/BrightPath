import { Prisma } from '@prisma/client';
import type {
  PublicationEvidence,
  PublicationRequest,
  ScopedPublicationRequest,
  PublicationReviewPort,
  PublicationSourcePort,
  PublicationTx,
  CatalogueProjection,
  ReviewedPublication,
} from './catalogue-publication.types';
import { SCHOOL_SCOPED_FAMILIES } from './catalogue-publication.types';
import {
  catalogueIdentity,
  publicationScope,
  refusePublication,
  scopeKeyOf,
  validateCatalogueProjection,
  validatePublication,
  validatePublicationRequest,
} from './catalogue-publication-validation.helper';

/** Reviewed import sources are their own append-only catalogue, not a plan,
 * provider account, release switch or unverified fixture in a runtime table. */
export type CatalogueSourceDraft = Omit<
  PublicationEvidence,
  'reviewerId' | 'reviewRef' | 'reviewedAt' | 'state'
> & {
  projection: CatalogueProjection;
};
type StoredDraft = Omit<
  CatalogueSourceDraft,
  'effectiveFrom' | 'effectiveTo'
> & { effectiveFrom: string; effectiveTo: string };
interface SourceRow {
  body: StoredDraft;
}
export interface DecisionRow {
  decision_version: number;
  decision: 'reviewed' | 'revoked';
  actor_id: string;
  review_ref: string;
  reason: string;
  decided_at: Date;
}
export interface SourceDecision extends PublicationRequest {
  decision: 'reviewed' | 'revoked';
  reviewRef: string;
  reason: string;
}
async function lockSource(tx: PublicationTx, r: PublicationRequest) {
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(
    ${JSON.stringify(['catalogue-source', r.family, r.sourceRef, r.sourceVersion])}, 0))`);
}
/** A school family is read only inside the session's tenant (`null` matches no
 * row); every other family only in the platform scope. */
function readableScope(r: ScopedPublicationRequest) {
  if (!SCHOOL_SCOPED_FAMILIES.includes(r.family))
    return Prisma.sql`scope_key = 'platform'`;
  const tenant = Prisma.sql`tenant_id = ${r.tenantId}::uuid`;
  return r.schoolId === undefined
    ? tenant
    : Prisma.sql`${tenant} AND organization_id = ${r.schoolId}::uuid`;
}
/** `scopeKey` is the tenant and school of the source already read. */
async function latestDecision(
  tx: PublicationTx,
  r: PublicationRequest,
  scopeKey: string,
) {
  const rows = await tx.$queryRaw<DecisionRow[]>(Prisma.sql`
    SELECT decision_version, decision, actor_id, review_ref, reason, decided_at
    FROM public.governed_catalogue_source_decisions
    WHERE family = ${r.family} AND source_ref = ${r.sourceRef} AND source_version = ${r.sourceVersion}
      AND scope_key = ${scopeKey}
    ORDER BY decision_version DESC LIMIT 1`);
  return rows[0];
}
function publication(body: StoredDraft, d: DecisionRow): ReviewedPublication {
  return {
    ...body,
    effectiveFrom: new Date(body.effectiveFrom),
    effectiveTo: new Date(body.effectiveTo),
    reviewerId: d.actor_id,
    reviewRef: d.review_ref,
    reviewedAt: d.decided_at,
    state: d.decision,
  };
}
async function authorized<Tx extends PublicationTx>(
  tx: Tx,
  p: CatalogueProjection,
  person: string,
  ref: string,
  review: PublicationReviewPort<Tx>,
) {
  const scope = publicationScope(p);
  const allowed = scope
    ? await review.isSchoolPublicationApprover(
        tx,
        scope.organizationId,
        p.family,
        person,
      )
    : await review.isPlatformReviewer(tx, p.family, person, ref);
  if (!allowed)
    refusePublication(
      scope
        ? 'CATALOGUE_NAMED_APPROVER_REQUIRED'
        : 'CATALOGUE_REVIEWER_REQUIRED',
    );
}
function nonCommercial(r: PublicationRequest): void {
  if (
    r.family === 'plan_entitlements' ||
    r.family === 'entitlement_operation_maps'
  )
    refusePublication('CATALOGUE_PRICE_LIST_SOURCE_REQUIRED');
}
/** Stage one immutable source version. It is not publishable until separately
 * reviewed. Authoring authority is explicit and confers no self-review power. */
export async function stageCatalogueSource<Tx extends PublicationTx>(
  tx: Tx,
  actorId: string,
  draft: CatalogueSourceDraft,
  review: PublicationReviewPort<Tx>,
) {
  const r = {
    actorId,
    family: draft.projection.family,
    sourceRef: draft.sourceRef,
    sourceVersion: draft.sourceVersion,
  };
  validatePublicationRequest(r);
  nonCommercial(r);
  validateCatalogueProjection(draft);
  if (
    draft.authorId !== actorId ||
    draft.catalogueKey !== catalogueIdentity(draft.projection)
  )
    refusePublication('CATALOGUE_SOURCE_BINDING_MISMATCH');
  // Source lock first, as in decide and publish: a binding may take its own
  // grant lock, and two orders would deadlock a re-stage against a decision.
  await lockSource(tx, r);
  await authorized(tx, draft.projection, actorId, draft.provenanceRef, review);
  const scope = publicationScope(draft.projection);
  const scopeKey = scopeKeyOf(draft.projection);
  const body = JSON.stringify(draft);
  const prior = await tx.$queryRaw<{ matches: boolean }[]>(Prisma.sql`
    SELECT body = ${body}::jsonb AS matches FROM public.governed_catalogue_sources
    WHERE family = ${r.family} AND source_ref = ${r.sourceRef} AND source_version = ${r.sourceVersion}
      AND scope_key = ${scopeKey}`);
  if (prior.length) {
    if (!prior[0].matches)
      refusePublication('CATALOGUE_SOURCE_VERSION_CONFLICT');
    return {
      state: 'draft' as const,
      sourceRef: r.sourceRef,
      sourceVersion: r.sourceVersion,
    };
  }
  // The source key is global, so another scope may hold it without being read.
  const inserted = await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.governed_catalogue_sources(family, source_ref, source_version, author_id, scope_key, tenant_id, organization_id, body)
    VALUES (${r.family}, ${r.sourceRef}, ${r.sourceVersion}, ${actorId}::uuid, ${scopeKey},
      ${scope?.tenantId ?? null}::uuid, ${scope?.organizationId ?? null}::uuid, ${body}::jsonb)
    ON CONFLICT (family, source_ref, source_version) DO NOTHING`);
  if (inserted === 0) refusePublication('CATALOGUE_SOURCE_VERSION_CONFLICT');
  return {
    state: 'draft' as const,
    sourceRef: r.sourceRef,
    sourceVersion: r.sourceVersion,
  };
}
/** Approval/revocation appends a decision while holding the very lock the
 * publication reader uses. A revoked source version cannot be re-approved. */
export async function decideCatalogueSource<Tx extends PublicationTx>(
  tx: Tx,
  r: SourceDecision & ScopedPublicationRequest,
  review: PublicationReviewPort<Tx>,
  now: Date,
) {
  validatePublicationRequest(r);
  nonCommercial(r);
  if (!r.reviewRef.trim() || !r.reason.trim())
    refusePublication('CATALOGUE_PUBLICATION_INVALID');
  await lockSource(tx, r);
  const rows = await tx.$queryRaw<SourceRow[]>(Prisma.sql`
    SELECT body FROM public.governed_catalogue_sources WHERE family = ${r.family}
      AND source_ref = ${r.sourceRef} AND source_version = ${r.sourceVersion}
      AND ${readableScope(r)}`);
  if (!rows.length) refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  const body = rows[0].body;
  await authorized(tx, body.projection, r.actorId, r.reviewRef, review);
  if (body.authorId === r.actorId)
    refusePublication('CATALOGUE_SEPARATION_REQUIRED');
  const scopeKey = scopeKeyOf(body.projection);
  const previous = await latestDecision(tx, r, scopeKey);
  if (
    previous?.decision === r.decision &&
    previous.actor_id === r.actorId &&
    previous.review_ref === r.reviewRef &&
    previous.reason === r.reason
  )
    return previous;
  if (
    previous?.decision === 'revoked' ||
    (previous?.decision === 'reviewed' && r.decision === 'reviewed') ||
    (!previous && r.decision === 'revoked')
  )
    refusePublication('CATALOGUE_SOURCE_DECISION_CONFLICT');
  if (r.decision === 'reviewed') {
    const s = publication(body, {
      decision_version: 1,
      decision: 'reviewed',
      actor_id: r.actorId,
      review_ref: r.reviewRef,
      reason: r.reason,
      decided_at: now,
    });
    validatePublication({ ...r, actorId: body.authorId }, s, now);
  }
  const scope = publicationScope(body.projection);
  const decisions = await tx.$queryRaw<DecisionRow[]>(Prisma.sql`
    INSERT INTO public.governed_catalogue_source_decisions(family, source_ref, source_version, author_id,
      scope_key, tenant_id, organization_id, decision_version, decision, actor_id, review_ref, reason, decided_at)
    VALUES (${r.family}, ${r.sourceRef}, ${r.sourceVersion}, ${body.authorId}::uuid,
      ${scopeKey}, ${scope?.tenantId ?? null}::uuid, ${scope?.organizationId ?? null}::uuid,
      ${(previous?.decision_version ?? 0) + 1}, ${r.decision}, ${r.actorId}::uuid, ${r.reviewRef}, ${r.reason}, ${now})
    RETURNING decision_version, decision, actor_id, review_ref, reason, decided_at`);
  return decisions[0];
}
/** One exact source version with its latest decision, for the person about to
 * review or publish it. Only the holders of the family may read it, and a
 * version outside the reader's scope answers as a missing one. */
export async function readCatalogueSource<Tx extends PublicationTx>(
  tx: Tx,
  r: ScopedPublicationRequest,
  review: PublicationReviewPort<Tx>,
) {
  validatePublicationRequest(r);
  nonCommercial(r);
  await lockSource(tx, r);
  const rows = await tx.$queryRaw<SourceRow[]>(Prisma.sql`
    SELECT body FROM public.governed_catalogue_sources WHERE family = ${r.family}
      AND source_ref = ${r.sourceRef} AND source_version = ${r.sourceVersion}
      AND ${readableScope(r)}`);
  if (!rows.length) refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  const body = rows[0].body;
  await authorized(tx, body.projection, r.actorId, r.sourceRef, review);
  const scopeKey = scopeKeyOf(body.projection);
  return { body, decision: (await latestDecision(tx, r, scopeKey)) ?? null };
}
/** Concrete default source binding: only the persisted, independently reviewed
 * exact version, not caller assertions. Commercial terms have a separate port. */
export class DatabasePublicationSource implements PublicationSourcePort {
  async load(
    tx: PublicationTx,
    r: ScopedPublicationRequest,
  ): Promise<ReviewedPublication | null> {
    if (
      r.family === 'plan_entitlements' ||
      r.family === 'entitlement_operation_maps'
    )
      return null;
    await lockSource(tx, r);
    const rows = await tx.$queryRaw<SourceRow[]>(Prisma.sql`
      SELECT body FROM public.governed_catalogue_sources WHERE family = ${r.family}
        AND source_ref = ${r.sourceRef} AND source_version = ${r.sourceVersion}
        AND author_id = ${r.actorId}::uuid AND ${readableScope(r)}`);
    if (!rows.length) return null;
    const scopeKey = scopeKeyOf(rows[0].body.projection);
    const decision = await latestDecision(tx, r, scopeKey);
    if (!decision || decision.decision !== 'reviewed') return null;
    return publication(rows[0].body, decision);
  }
}
