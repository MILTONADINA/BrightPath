import { Prisma } from '@prisma/client';
import type {
  PublicationEvidence,
  PublicationRequest,
  PublicationScope,
  ScopedPublicationRequest,
  PublicationReviewPort,
  PublicationSourcePort,
  PublicationTx,
  CatalogueProjection,
  ReviewedPublication,
} from './catalogue-publication.types';
import { canonicalDigest } from '../common/page-consistency.helper';
import {
  catalogueTables,
  draftFromColumns,
  hasCanonicalIds,
  insertSql,
  named,
  isSchoolFamily,
  requestScope,
  scopeFilter,
  scopeValues,
  sourceColumns,
  sourceColumnValues,
  sourceSelectList,
} from './catalogue-source-columns.helper';
import {
  catalogueIdentity,
  publicationScope,
  refusePublication,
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
type SourceRow = Record<string, unknown>;
/** The one lock of a source version; a school's key carries tenant and school. */
export async function lockSource(
  tx: PublicationTx,
  r: PublicationRequest,
  scope: PublicationScope | null,
) {
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(
    ${JSON.stringify([
      'catalogue-source',
      r.family,
      scope?.tenantId ?? null,
      scope?.organizationId ?? null,
      r.sourceRef,
      r.sourceVersion,
    ])}, 0))`);
}
async function readSource(
  tx: PublicationTx,
  r: PublicationRequest,
  scope: PublicationScope | null,
  author = Prisma.empty,
): Promise<CatalogueSourceDraft | undefined> {
  const rows = await tx.$queryRaw<SourceRow[]>(Prisma.sql`
    SELECT ${sourceSelectList(r.family)} FROM ${catalogueTables(r.family).sources}
    WHERE ${scopeFilter(scope)}family = ${r.family} AND source_ref = ${r.sourceRef}
      AND source_version = ${r.sourceVersion}${author}`);
  return rows.length ? draftFromColumns(rows[0], r.family, scope) : undefined;
}
async function latestDecision(
  tx: PublicationTx,
  r: PublicationRequest,
  scope: PublicationScope | null,
) {
  const rows = await tx.$queryRaw<DecisionRow[]>(Prisma.sql`
    SELECT decision_version, decision, actor_id, review_ref, reason, decided_at
    FROM ${catalogueTables(r.family).decisions}
    WHERE ${scopeFilter(scope)}family = ${r.family} AND source_ref = ${r.sourceRef}
      AND source_version = ${r.sourceVersion}
    ORDER BY decision_version DESC LIMIT 1`);
  return rows[0];
}
function publication(
  draft: CatalogueSourceDraft,
  d: DecisionRow,
): ReviewedPublication {
  return {
    ...draft,
    reviewerId: d.actor_id,
    reviewRef: d.review_ref,
    reviewedAt: d.decided_at,
    state: d.decision,
  };
}
/** Compared through the stored columns, so nothing outside them counts. */
const columnsDigest = (draft: CatalogueSourceDraft) =>
  canonicalDigest(JSON.parse(JSON.stringify(sourceColumns(draft))));
async function authorized<Tx extends PublicationTx>(
  tx: Tx,
  p: CatalogueProjection,
  person: string,
  ref: string,
  review: PublicationReviewPort<Tx>,
) {
  const scope = publicationScope(p);
  const allowed = scope
    ? await review.isNamedApprover(tx, scope.organizationId, p.family, person)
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
  if (
    !hasCanonicalIds(draft) ||
    Number.isNaN(draft.effectiveFrom.getTime()) ||
    Number.isNaN(draft.effectiveTo.getTime())
  )
    refusePublication('CATALOGUE_PUBLICATION_INVALID');
  const scope = publicationScope(draft.projection);
  // Source lock first, as in decide and publish: a binding may take its own
  // grant lock, and two orders would deadlock a re-stage against a decision.
  await lockSource(tx, r, scope);
  await authorized(tx, draft.projection, actorId, draft.provenanceRef, review);
  const staged = {
    state: 'draft' as const,
    sourceRef: r.sourceRef,
    sourceVersion: r.sourceVersion,
  };
  const prior = await readSource(tx, r, scope);
  if (prior) {
    if (columnsDigest(prior) !== columnsDigest(draft))
      refusePublication('CATALOGUE_SOURCE_VERSION_CONFLICT');
    return staged;
  }
  const values: Parameters<typeof insertSql>[1] = [
    ...scopeValues(scope),
    [named`family`, Prisma.sql`${r.family}`],
    ...sourceColumnValues(draft),
  ];
  const key = scope
    ? Prisma.sql`tenant_id, organization_id, family, source_ref, source_version`
    : Prisma.sql`family, source_ref, source_version`;
  const inserted = await tx.$executeRaw(Prisma.sql`
    ${insertSql(catalogueTables(r.family).sources, values)}
    ON CONFLICT (${key}) DO NOTHING`);
  if (inserted === 0) refusePublication('CATALOGUE_SOURCE_VERSION_CONFLICT');
  return staged;
}
/** Approval/revocation appends a decision while holding the very lock the
 * publication reader uses. A revoked source version cannot be re-approved.
 * A school family proves the caller at the named school before any read. */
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
  const scope = requestScope(r);
  if (isSchoolFamily(r.family) && !scope)
    refusePublication('CATALOGUE_NAMED_APPROVER_REQUIRED');
  await lockSource(tx, r, scope);
  if (
    scope &&
    !(await review.isNamedApprover(
      tx,
      scope.organizationId,
      r.family,
      r.actorId,
    ))
  )
    refusePublication('CATALOGUE_NAMED_APPROVER_REQUIRED');
  const draft = await readSource(tx, r, scope);
  if (!draft) refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  if (!scope)
    await authorized(tx, draft.projection, r.actorId, r.reviewRef, review);
  if (draft.authorId === r.actorId)
    refusePublication('CATALOGUE_SEPARATION_REQUIRED');
  const previous = await latestDecision(tx, r, scope);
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
  // A published event type stays subscribable: a revocation would record a
  // withdrawal that nothing carries out. The source lock serializes publish.
  if (r.decision === 'revoked' && r.family === 'webhook_event_types') {
    const published = await tx.$queryRaw<
      { published_source: string }[]
    >(Prisma.sql`
      SELECT id AS published_source FROM public.governed_catalogue_publications
      WHERE family = ${r.family} AND source_ref = ${r.sourceRef}
        AND source_version = ${r.sourceVersion}
      LIMIT 1`);
    if (published.length)
      refusePublication('CATALOGUE_PUBLISHED_SOURCE_NOT_REVOCABLE');
  }
  if (r.decision === 'reviewed') {
    const s = publication(draft, {
      decision_version: 1,
      decision: 'reviewed',
      actor_id: r.actorId,
      review_ref: r.reviewRef,
      reason: r.reason,
      decided_at: now,
    });
    validatePublication({ ...r, actorId: draft.authorId }, s, now);
  }
  const values: Parameters<typeof insertSql>[1] = [
    ...scopeValues(scope),
    [named`family`, Prisma.sql`${r.family}`],
    [named`source_ref`, Prisma.sql`${r.sourceRef}`],
    [named`source_version`, Prisma.sql`${r.sourceVersion}`],
    [named`author_id`, Prisma.sql`${draft.authorId}::uuid`],
    [
      named`decision_version`,
      Prisma.sql`${(previous?.decision_version ?? 0) + 1}`,
    ],
    [named`decision`, Prisma.sql`${r.decision}`],
    [named`actor_id`, Prisma.sql`${r.actorId}::uuid`],
    [named`review_ref`, Prisma.sql`${r.reviewRef}`],
    [named`reason`, Prisma.sql`${r.reason}`],
    [named`decided_at`, Prisma.sql`${now}`],
  ];
  const decisions = await tx.$queryRaw<DecisionRow[]>(Prisma.sql`
    ${insertSql(catalogueTables(r.family).decisions, values)}
    RETURNING decision_version, decision, actor_id, review_ref, reason, decided_at`);
  return decisions[0];
}
/** Concrete default source binding: only the persisted, independently reviewed
 * exact version, not caller assertions. Commercial terms have a separate port.
 * The publisher proves the named school before calling this. */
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
    const scope = requestScope(r);
    if (isSchoolFamily(r.family) && !scope) return null;
    await lockSource(tx, r, scope);
    const draft = await readSource(
      tx,
      r,
      scope,
      Prisma.sql` AND author_id = ${r.actorId}::uuid`,
    );
    if (!draft) return null;
    const decision = await latestDecision(tx, r, scope);
    if (!decision || decision.decision !== 'reviewed') return null;
    return publication(draft, decision);
  }
}
