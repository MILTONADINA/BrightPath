import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import type {
  LocalePolicyDraftSchemaVariantDto,
  LocalePolicySchemaVariantDraftDto,
  LocalePolicySchemaVariantPublicationDto,
} from './dto/locale-policy-variant-lifecycle.dto';
import { LifecycleRefusalException } from './locale-policy-lifecycle.refusal';
import { localePolicyNotFound } from './locale-policy-request';

type Tx = Prisma.TransactionClient;
type Publications = Pick<Tx, 'institution_schema_variant_publications'>;

/**
 * LC-004: a published variant is withheld before its effective date, and once a
 * publication that supersedes it has taken effect. Variants with no publication
 * record are untouched (they behave as before this lifecycle).
 */
export async function variantWithheld(
  db: Publications,
  variantId: string,
  now: Date,
): Promise<boolean> {
  const hit = await db.institution_schema_variant_publications.findFirst({
    where: {
      OR: [
        { variant_id: variantId, effective_from: { gt: now } },
        { supersedes_variant_id: variantId, effective_from: { lte: now } },
      ],
    },
    select: { variant_id: true },
  });
  return Boolean(hit);
}

/** The ids of every variant withheld at `now`, read completely. */
export async function withheldVariantIds(
  db: Publications,
  now: Date,
): Promise<string[]> {
  const rows = await readCompleteSet(
    'schema variant publications not in force',
    (take, cursorId) =>
      db.institution_schema_variant_publications.findMany({
        where: {
          OR: [
            { effective_from: { gt: now } },
            {
              supersedes_variant_id: { not: null },
              effective_from: { lte: now },
            },
          ],
        },
        select: {
          id: true,
          variant_id: true,
          supersedes_variant_id: true,
          effective_from: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: 20000 },
  );
  return rows.flatMap((r) =>
    r.effective_from > now
      ? [r.variant_id]
      : r.supersedes_variant_id
        ? [r.supersedes_variant_id]
        : [],
  );
}

export function variantDraftView(
  row: Prisma.institution_schema_variant_draftsGetPayload<object>,
): LocalePolicySchemaVariantDraftDto {
  return {
    id: row.id,
    kind: row.kind,
    code: row.code,
    name: row.name,
    version: row.version,
    institution_types: row.institution_types,
    availability: row.availability,
    supersedes_variant_id: row.supersedes_variant_id ?? null,
    effective_from: row.effective_from.toISOString(),
    reason: row.reason,
    drafted_by: row.drafted_by,
    created_at: row.created_at.toISOString(),
  };
}

export function variantPublicationView(
  row: Prisma.institution_schema_variant_publicationsGetPayload<object>,
): LocalePolicySchemaVariantPublicationDto {
  return {
    id: row.id,
    variant_id: row.variant_id,
    draft_id: row.draft_id,
    kind: row.kind,
    code: row.code,
    supersedes_variant_id: row.supersedes_variant_id ?? null,
    effective_from: row.effective_from.toISOString(),
    decision_ref: row.decision_ref,
    drafted_by: row.drafted_by,
    published_by: row.published_by,
    created_at: row.created_at.toISOString(),
  };
}

export async function insertVariantDraft(
  tx: Tx,
  actorId: string,
  dto: LocalePolicyDraftSchemaVariantDto,
): Promise<LocalePolicySchemaVariantDraftDto> {
  if (dto.supersedes_variant_id) {
    const base = await tx.institution_schema_variants.findFirst({
      where: {
        id: dto.supersedes_variant_id,
        kind: dto.kind,
        code: dto.code,
      },
      select: { id: true },
    });
    if (!base)
      throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
  }
  const row = await tx.institution_schema_variant_drafts.create({
    data: {
      kind: dto.kind,
      code: dto.code,
      name: dto.name,
      version: dto.version,
      institution_types: dto.institution_types,
      availability: dto.availability,
      supersedes_variant_id: dto.supersedes_variant_id ?? null,
      effective_from: new Date(dto.effective_from),
      reason: dto.reason,
      drafted_by: actorId,
    },
  });
  return variantDraftView(row);
}

/**
 * LC-001, LC-004: a different operator turns a draft into a new variant row and
 * its publication record. The draft must replace the current head of its line
 * and take effect strictly later.
 */
export async function publishVariantDraft(
  tx: Tx,
  actorId: string,
  draftId: string,
  decisionRef: string,
): Promise<LocalePolicySchemaVariantPublicationDto> {
  const draft = await tx.institution_schema_variant_drafts.findFirst({
    where: { id: draftId },
  });
  if (!draft) throw localePolicyNotFound();
  if (draft.drafted_by === actorId)
    throw new LifecycleRefusalException('LOCALE.CONTROL.SAME_OPERATOR');
  const publications = tx.institution_schema_variant_publications;
  if (await publications.findFirst({ where: { draft_id: draftId } }))
    throw new LifecycleRefusalException('LOCALE.LIFECYCLE.ALREADY_PUBLISHED');
  const line = { kind: draft.kind, code: draft.code };
  // LC-010: only the newest draft of the line is published.
  const newer = await tx.institution_schema_variant_drafts.findFirst({
    where: { ...line, created_at: { gt: draft.created_at } },
    select: { id: true },
  });
  if (newer) throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
  const taken = await tx.institution_schema_variants.findFirst({
    where: { ...line, version: draft.version },
    select: { id: true },
  });
  if (taken)
    throw new LifecycleRefusalException('LOCALE.LIFECYCLE.VERSION_EXISTS');
  const head = await publications.findFirst({
    where: line,
    orderBy: { effective_from: 'desc' },
  });
  if (head) {
    if (draft.supersedes_variant_id !== head.variant_id)
      throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
    if (draft.effective_from <= head.effective_from)
      throw new LifecycleRefusalException(
        'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER',
      );
  }
  const variant = await tx.institution_schema_variants.create({
    data: {
      ...line,
      name: draft.name,
      version: draft.version,
      institution_types: draft.institution_types,
      status: draft.availability,
      admitted_by_decision: decisionRef,
    },
  });
  const publication = await publications.create({
    data: {
      ...line,
      variant_id: variant.id,
      draft_id: draft.id,
      supersedes_variant_id: draft.supersedes_variant_id,
      effective_from: draft.effective_from,
      decision_ref: decisionRef,
      drafted_by: draft.drafted_by,
      published_by: actorId,
    },
  });
  return variantPublicationView(publication);
}

/** The record an earlier attempt of the same intent made (replay). */
export async function readVariantDraft(tx: Tx, id: string) {
  const row = await tx.institution_schema_variant_drafts.findFirst({
    where: { id },
  });
  if (!row) throw localePolicyNotFound();
  return variantDraftView(row);
}

export async function readVariantPublication(tx: Tx, id: string) {
  const row = await tx.institution_schema_variant_publications.findFirst({
    where: { id },
  });
  if (!row) throw localePolicyNotFound();
  return variantPublicationView(row);
}
