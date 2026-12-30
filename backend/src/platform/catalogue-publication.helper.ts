import { Prisma } from '@prisma/client';
import type {
  ScopedPublicationRequest,
  PublicationSourcePort,
  PublicationReviewPort,
  PublicationTx,
  PublicationReceipt,
} from './catalogue-publication.types';
import {
  publicationScope,
  refusePublication,
  scopeKeyOf,
  validatePublication,
  validatePublicationRequest,
} from './catalogue-publication-validation.helper';
import { insertCatalogueProjection } from './catalogue-publication-write.helper';

/** Runs only inside a database transaction. Source/grant bindings must hold
 * their evidence/revocation locks through commit. No release admission is written.
 * Pattern: academic-publication-policy.service.ts:115-153, with an immutable
 * publication fact instead of updating a signed policy or historical catalogue.
 */
export async function publishCatalogueVersion<Tx extends PublicationTx>(
  tx: Tx,
  request: ScopedPublicationRequest,
  source: PublicationSourcePort,
  review: PublicationReviewPort<Tx>,
  now: Date,
): Promise<PublicationReceipt> {
  validatePublicationRequest(request);
  const s = await source.load(tx, request);
  if (!s) refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  const scope = publicationScope(s.projection);
  // Another tenant's source answers as a missing one, whatever its state.
  if (scope && scope.tenantId !== request.tenantId)
    refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  validatePublication(request, s, now);
  // A school family needs both people still named now: the reviewer who
  // approved and the author who publishes, not only when the source was staged.
  const allowed = scope
    ? (await review.isSchoolPublicationApprover(
        tx,
        scope.organizationId,
        request.family,
        s.reviewerId,
      )) &&
      (await review.isSchoolPublicationApprover(
        tx,
        scope.organizationId,
        request.family,
        s.authorId,
      ))
    : await review.isPlatformReviewer(
        tx,
        request.family,
        s.reviewerId,
        s.reviewRef,
      );
  if (!allowed)
    refusePublication(
      scope
        ? 'CATALOGUE_NAMED_APPROVER_REQUIRED'
        : 'CATALOGUE_REVIEWER_REQUIRED',
    );
  const scopeKey = scopeKeyOf(s.projection);
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(
    ${JSON.stringify(['catalogue-publication', request.family, scopeKey, s.catalogueKey])}, 0))`);
  const binding = JSON.stringify(s);
  const replay = await tx.$queryRaw<
    (PublicationReceipt & { matches: boolean })[]
  >(Prisma.sql`
    SELECT id, family, catalogue_key, publication_version, source_ref, source_version, target_ref,
      source_binding = ${binding}::jsonb AS matches
    FROM public.governed_catalogue_publications
    WHERE family = ${request.family} AND source_ref = ${request.sourceRef}
      AND source_version = ${request.sourceVersion} AND scope_key = ${scopeKey}
      AND author_id = ${request.actorId}::uuid`);
  if (replay.length) {
    if (!replay[0].matches)
      refusePublication('CATALOGUE_SOURCE_VERSION_CONFLICT');
    const { matches: _matches, ...receipt } = replay[0];
    return receipt;
  }
  const prior = await tx.$queryRaw<
    { id: string; publication_version: number }[]
  >(Prisma.sql`
    SELECT id, publication_version FROM public.governed_catalogue_publications
    WHERE family = ${request.family} AND scope_key = ${scopeKey} AND catalogue_key = ${s.catalogueKey}
    ORDER BY publication_version DESC LIMIT 1`);
  if (
    s.publicationVersion !== (prior[0]?.publication_version ?? 0) + 1 ||
    s.supersedesId !== (prior[0]?.id ?? null)
  )
    refusePublication('CATALOGUE_PUBLICATION_STALE');
  const target = await insertCatalogueProjection(tx, s);
  const receipts = await tx.$queryRaw<PublicationReceipt[]>(Prisma.sql`
    INSERT INTO public.governed_catalogue_publications(family, scope_key, tenant_id, organization_id,
      catalogue_key, publication_version, source_ref, source_version, author_id, reviewer_id,
      review_ref, provenance_ref, reason, reviewed_at, effective_from, effective_to, supersedes_id,
      source_binding, target_ref)
    VALUES (${request.family}, ${scopeKey}, ${scope?.tenantId ?? null}::uuid, ${scope?.organizationId ?? null}::uuid,
      ${s.catalogueKey}, ${s.publicationVersion}, ${s.sourceRef}, ${s.sourceVersion}, ${s.authorId}::uuid,
      ${s.reviewerId}::uuid, ${s.reviewRef}, ${s.provenanceRef}, ${s.reason}, ${s.reviewedAt},
      ${s.effectiveFrom}, ${s.effectiveTo}, ${s.supersedesId}::uuid, ${binding}::jsonb, ${target})
    RETURNING id, family, catalogue_key, publication_version, source_ref, source_version, target_ref`);
  return receipts[0];
}
