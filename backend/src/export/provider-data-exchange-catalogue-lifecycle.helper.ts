/** feature 74 FR-011..FR-014: what a published source's row does after
 * publication. Every function runs inside the caller's transaction. */
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  latestDecision,
  lockSource,
} from '../platform/catalogue-publication-source.helper';
import {
  catalogueTables,
  draftFromColumns,
  scopeFilter,
  sourceSelectList,
} from '../platform/catalogue-source-columns.helper';
import type {
  PublicationFamily,
  PublicationScope,
} from '../platform/catalogue-publication.types';
import { refusePublication } from '../platform/catalogue-publication-validation.helper';

export interface SourceKey {
  family: PublicationFamily;
  sourceRef: string;
  sourceVersion: number;
}
/** `null` is the platform scope; a school source needs both predicates. */
export type SourceScope = PublicationScope | null;

interface Publication {
  id: string;
  publication_version: number;
}

async function publicationOf(
  tx: Prisma.TransactionClient,
  key: SourceKey,
  scope: SourceScope,
): Promise<Publication | undefined> {
  const rows = await tx.$queryRaw<Publication[]>(Prisma.sql`
    SELECT id, publication_version
    FROM ${catalogueTables(key.family).publications}
    WHERE ${scopeFilter(scope)}family = ${key.family} AND source_ref = ${key.sourceRef}
      AND source_version = ${key.sourceVersion}
    LIMIT 1`);
  return rows[0];
}

async function draftOf(
  tx: Prisma.TransactionClient,
  key: SourceKey,
  scope: SourceScope,
) {
  const rows = await tx.$queryRaw<Record<string, unknown>[]>(Prisma.sql`
    SELECT ${sourceSelectList(key.family)}
    FROM ${catalogueTables(key.family).sources}
    WHERE ${scopeFilter(scope)}family = ${key.family} AND source_ref = ${key.sourceRef}
      AND source_version = ${key.sourceVersion}`);
  return rows.length
    ? draftFromColumns(rows[0], key.family, scope)
    : undefined;
}

/** Another scope's source answers as absent. */
export async function readSource(
  tx: Prisma.TransactionClient,
  key: SourceKey,
  scope: SourceScope,
) {
  const draft = await draftOf(tx, key, scope);
  if (!draft) throw new NotFoundException('No such catalogue source.');
  const decision = await latestDecision(tx, { ...key, actorId: '' }, scope);
  const published = await publicationOf(tx, key, scope);
  return {
    family: key.family,
    source_ref: key.sourceRef,
    source_version: key.sourceVersion,
    source: draft,
    state: decision?.decision ?? 'draft',
    publication_id: published?.id ?? null,
    publication_version: published?.publication_version ?? null,
  };
}

/** Runs with a `revoked` decision: what the source published stops being used.
 * Nothing is deleted. */
export async function endPublished(
  tx: Prisma.TransactionClient,
  key: SourceKey,
  scope: SourceScope,
  lastDay: string | undefined,
): Promise<void> {
  const published = await publicationOf(tx, key, scope);
  if (!published) return;
  const p = (await draftOf(tx, key, scope))?.projection;
  if (!p) refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  if (p.family === 'exchange_connections') {
    await tx.exchange_connections.updateMany({
      where: { connection: p.connection },
      data: { evidence: {} },
    });
  } else if (p.family === 'exchange_schema_versions') {
    await tx.exchange_schema_versions.updateMany({
      where: { connection: p.connection, version: p.version },
      data: { status: 'withdrawn' },
    });
  } else if (p.family === 'identifier_mappings' && scope) {
    if (!lastDay) refusePublication('CATALOGUE_END_DAY_REQUIRED');
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      connection: p.connection,
      internal_id: p.internalId,
      version_no: published.publication_version,
    };
    const row = await tx.identifier_mappings.findFirst({
      where,
      select: { effective_from: true, effective_to: true },
    });
    const end = new Date(lastDay);
    if (
      !row ||
      Number.isNaN(end.getTime()) ||
      end < row.effective_from ||
      (row.effective_to !== null && end > row.effective_to)
    )
      refusePublication('CATALOGUE_END_DAY_INVALID');
    await tx.identifier_mappings.updateMany({
      where,
      data: { effective_to: end },
    });
  }
}

/** FR-012: `draft` to `active`, by the reviewer of record of a source that is
 * still reviewed. The source lock serializes this against a revocation. */
export async function activateSchemaVersion(
  tx: Prisma.TransactionClient,
  key: SourceKey,
  actorId: string,
) {
  const request = { ...key, actorId };
  await lockSource(tx, request, null);
  const published = await publicationOf(tx, key, null);
  const p = published && (await draftOf(tx, key, null))?.projection;
  if (p?.family !== 'exchange_schema_versions')
    refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  const decision = await latestDecision(tx, request, null);
  if (decision?.decision !== 'reviewed')
    refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  if (decision.actor_id !== actorId)
    refusePublication('CATALOGUE_SEPARATION_REQUIRED');
  const row = { connection: p.connection, version: p.version };
  const moved = await tx.exchange_schema_versions.updateMany({
    where: { ...row, status: 'draft' },
    data: { status: 'active' },
  });
  if (moved.count === 0) {
    const active = await tx.exchange_schema_versions.findFirst({
      where: { ...row, status: 'active' },
      select: { id: true },
    });
    if (!active) refusePublication('CATALOGUE_SOURCE_DECISION_CONFLICT');
  }
  return { version: p.version, status: 'active' as const };
}
