import { Prisma } from '@prisma/client';
import type {
  ScopedPublicationRequest,
  PublicationSourcePort,
  PublicationReviewPort,
  PublicationTx,
  PublicationReceipt,
} from './catalogue-publication.types';
import { canonicalDigest } from '../common/page-consistency.helper';
import { lockSource } from './catalogue-publication-source.helper';
import {
  catalogueTables,
  insertSql,
  named,
  isSchoolFamily,
  requestScope,
  scopeFilter,
  scopeValues,
} from './catalogue-source-columns.helper';
import {
  publicationScope,
  refusePublication,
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
  const scope = requestScope(request);
  if (isSchoolFamily(request.family)) {
    // The named school is only a claim until the caller's grant there is
    // proved, before the source is read. Source lock first, then grant lock.
    if (!scope) refusePublication('CATALOGUE_NAMED_APPROVER_REQUIRED');
    await lockSource(tx, request, scope);
    if (
      !(await review.isInstitutionReviewer(
        tx,
        scope.organizationId,
        request.family,
        request.actorId,
      ))
    )
      refusePublication('CATALOGUE_NAMED_APPROVER_REQUIRED');
  }
  const s = await source.load(tx, request);
  if (!s) refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  const held = publicationScope(s.projection);
  // Another school's source answers as a missing one, whatever its state.
  if (
    held &&
    (held.tenantId !== scope?.tenantId ||
      held.organizationId !== scope.organizationId)
  )
    refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  validatePublication(request, s, now);
  // A school family needs both people still named now: the reviewer who
  // approved and the author who publishes, not only when the source was staged.
  const allowed = scope
    ? (await review.isInstitutionReviewer(
        tx,
        scope.organizationId,
        request.family,
        s.reviewerId,
      )) &&
      (await review.isInstitutionReviewer(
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
  const table = catalogueTables(request.family).publications;
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(
    ${JSON.stringify([
      'catalogue-publication',
      request.family,
      scope?.tenantId ?? null,
      scope?.organizationId ?? null,
      s.catalogueKey,
    ])}, 0))`);
  // Dates must be strings first: canonical JSON renders a Date as {}.
  const digest = canonicalDigest(JSON.parse(JSON.stringify(s)));
  const replay = await tx.$queryRaw<
    (PublicationReceipt & { matches: boolean })[]
  >(Prisma.sql`
    SELECT id, family, catalogue_key, publication_version, source_ref, source_version, target_ref,
      source_digest = ${digest} AS matches
    FROM ${table}
    WHERE ${scopeFilter(scope)}family = ${request.family} AND source_ref = ${request.sourceRef}
      AND source_version = ${request.sourceVersion} AND author_id = ${request.actorId}::uuid`);
  if (replay.length) {
    if (!replay[0].matches)
      refusePublication('CATALOGUE_SOURCE_VERSION_CONFLICT');
    const { matches: _matches, ...receipt } = replay[0];
    return receipt;
  }
  const prior = await tx.$queryRaw<
    { id: string; publication_version: number }[]
  >(Prisma.sql`
    SELECT id, publication_version FROM ${table}
    WHERE ${scopeFilter(scope)}family = ${request.family} AND catalogue_key = ${s.catalogueKey}
    ORDER BY publication_version DESC LIMIT 1`);
  if (
    s.publicationVersion !== (prior[0]?.publication_version ?? 0) + 1 ||
    s.supersedesId !== (prior[0]?.id ?? null)
  )
    refusePublication('CATALOGUE_PUBLICATION_STALE');
  const target = await insertCatalogueProjection(tx, s);
  const values: Parameters<typeof insertSql>[1] = [
    ...scopeValues(scope),
    [named`family`, Prisma.sql`${request.family}`],
    [named`catalogue_key`, Prisma.sql`${s.catalogueKey}`],
    [named`publication_version`, Prisma.sql`${s.publicationVersion}`],
    [named`source_ref`, Prisma.sql`${s.sourceRef}`],
    [named`source_version`, Prisma.sql`${s.sourceVersion}`],
    [named`author_id`, Prisma.sql`${s.authorId}::uuid`],
    [named`reviewer_id`, Prisma.sql`${s.reviewerId}::uuid`],
    [named`review_ref`, Prisma.sql`${s.reviewRef}`],
    [named`provenance_ref`, Prisma.sql`${s.provenanceRef}`],
    [named`reason`, Prisma.sql`${s.reason}`],
    [named`reviewed_at`, Prisma.sql`${s.reviewedAt}`],
    [named`effective_from`, Prisma.sql`${s.effectiveFrom}`],
    [named`effective_to`, Prisma.sql`${s.effectiveTo}`],
    [named`supersedes_id`, Prisma.sql`${s.supersedesId}::uuid`],
    [named`source_digest`, Prisma.sql`${digest}`],
    [named`target_ref`, Prisma.sql`${target}`],
  ];
  const receipts = await tx.$queryRaw<PublicationReceipt[]>(Prisma.sql`
    ${insertSql(table, values)}
    RETURNING id, family, catalogue_key, publication_version, source_ref, source_version, target_ref`);
  return receipts[0];
}
