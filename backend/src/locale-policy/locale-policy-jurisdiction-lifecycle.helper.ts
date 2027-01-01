import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import type {
  LocalePolicyDraftJurisdictionDto,
  LocalePolicyJurisdictionDraftDto,
  LocalePolicyJurisdictionPublicationDto,
} from './dto/locale-policy-jurisdiction-lifecycle.dto';
import { LifecycleRefusalException } from './locale-policy-lifecycle.refusal';
import { localePolicyNotFound } from './locale-policy-request';

type Tx = Prisma.TransactionClient;

/**
 * LC-004: the tenant's profiles that are not in force at `now`: published ahead
 * of their effective date, or superseded by a publication that has taken effect.
 */
export async function withheldProfileIds(
  db: Pick<Tx, 'jurisdiction_profile_publications'>,
  tenantId: string,
  now: Date,
): Promise<string[]> {
  const rows = await readCompleteSet(
    'jurisdiction publications of the tenant',
    (take, cursorId) =>
      db.jurisdiction_profile_publications.findMany({
        where: { tenant_id: tenantId },
        select: {
          id: true,
          profile_id: true,
          supersedes_profile_id: true,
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
      ? [r.profile_id]
      : r.supersedes_profile_id
        ? [r.supersedes_profile_id]
        : [],
  );
}

export function jurisdictionDraftView(
  row: Prisma.jurisdiction_profile_draftsGetPayload<object>,
): LocalePolicyJurisdictionDraftDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    country_code: row.country_code,
    matrix_version: row.matrix_version,
    rights_deadline_policy_ref: row.rights_deadline_policy_ref,
    retention_policy_ref: row.retention_policy_ref,
    supersedes_profile_id: row.supersedes_profile_id ?? null,
    effective_from: row.effective_from.toISOString(),
    reason: row.reason,
    supplied_by: row.supplied_by ?? null,
    drafted_by: row.drafted_by,
    created_at: row.created_at.toISOString(),
  };
}

export function jurisdictionPublicationView(
  row: Prisma.jurisdiction_profile_publicationsGetPayload<object>,
): LocalePolicyJurisdictionPublicationDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    profile_id: row.profile_id,
    draft_id: row.draft_id,
    supersedes_profile_id: row.supersedes_profile_id ?? null,
    effective_from: row.effective_from.toISOString(),
    decision_ref: row.decision_ref,
    drafted_by: row.drafted_by,
    published_by: row.published_by,
    created_at: row.created_at.toISOString(),
  };
}

export async function insertJurisdictionDraft(
  tx: Tx,
  actorId: string,
  dto: LocalePolicyDraftJurisdictionDto,
): Promise<LocalePolicyJurisdictionDraftDto> {
  const tenant = await tx.tenants.findFirst({
    where: { id: dto.tenant_id },
    select: { id: true },
  });
  if (!tenant) throw localePolicyNotFound();
  if (dto.supersedes_profile_id) {
    const base = await tx.jurisdiction_profiles.findFirst({
      where: { id: dto.supersedes_profile_id, tenant_id: dto.tenant_id },
      select: { id: true },
    });
    if (!base)
      throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
  }
  const row = await tx.jurisdiction_profile_drafts.create({
    data: {
      tenant_id: dto.tenant_id,
      country_code: dto.country_code,
      matrix_version: dto.matrix_version,
      rights_deadline_policy_ref: dto.rights_deadline_policy_ref,
      retention_policy_ref: dto.retention_policy_ref,
      supersedes_profile_id: dto.supersedes_profile_id ?? null,
      effective_from: new Date(dto.effective_from),
      reason: dto.reason,
      supplied_by: dto.supplied_by,
      drafted_by: actorId,
    },
  });
  return jurisdictionDraftView(row);
}

/**
 * LC-001, LC-004: a different operator turns a draft of one tenant into its
 * profile row and publication record.
 */
export async function publishJurisdictionDraft(
  tx: Tx,
  actorId: string,
  target: { draftId: string; tenantId: string; decisionRef: string },
): Promise<LocalePolicyJurisdictionPublicationDto> {
  const { draftId, tenantId, decisionRef } = target;
  const draft = await tx.jurisdiction_profile_drafts.findFirst({
    where: { id: draftId, tenant_id: tenantId },
  });
  if (!draft) throw localePolicyNotFound();
  if (draft.drafted_by === actorId)
    throw new LifecycleRefusalException('LOCALE.CONTROL.SAME_OPERATOR');
  const publications = tx.jurisdiction_profile_publications;
  if (
    await publications.findFirst({
      where: { draft_id: draftId, tenant_id: tenantId },
    })
  )
    throw new LifecycleRefusalException('LOCALE.LIFECYCLE.ALREADY_PUBLISHED');
  // LC-010: only the tenant's newest draft is published.
  const newer = await tx.jurisdiction_profile_drafts.findFirst({
    where: { tenant_id: tenantId, created_at: { gt: draft.created_at } },
    select: { id: true },
  });
  if (newer) throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
  const taken = await tx.jurisdiction_profiles.findFirst({
    where: { tenant_id: tenantId, matrix_version: draft.matrix_version },
    select: { id: true },
  });
  if (taken)
    throw new LifecycleRefusalException('LOCALE.LIFECYCLE.VERSION_EXISTS');
  const head = await publications.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { effective_from: 'desc' },
  });
  if (head) {
    if (draft.supersedes_profile_id !== head.profile_id)
      throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
    if (draft.effective_from <= head.effective_from)
      throw new LifecycleRefusalException(
        'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER',
      );
  }
  const profile = await tx.jurisdiction_profiles.create({
    data: {
      tenant_id: tenantId,
      country_code: draft.country_code,
      matrix_version: draft.matrix_version,
      rights_deadline_policy_ref: draft.rights_deadline_policy_ref,
      retention_policy_ref: draft.retention_policy_ref,
      approved_by_decision: decisionRef,
    },
  });
  const publication = await publications.create({
    data: {
      tenant_id: tenantId,
      profile_id: profile.id,
      draft_id: draft.id,
      supersedes_profile_id: draft.supersedes_profile_id,
      effective_from: draft.effective_from,
      decision_ref: decisionRef,
      drafted_by: draft.drafted_by,
      published_by: actorId,
    },
  });
  return jurisdictionPublicationView(publication);
}

/** The record an earlier attempt of the same intent made (replay). */
export async function readJurisdictionDraft(
  tx: Tx,
  id: string,
  tenantId: string,
) {
  const row = await tx.jurisdiction_profile_drafts.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!row) throw localePolicyNotFound();
  return jurisdictionDraftView(row);
}

export async function readJurisdictionPublication(
  tx: Tx,
  id: string,
  tenantId: string,
) {
  const row = await tx.jurisdiction_profile_publications.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!row) throw localePolicyNotFound();
  return jurisdictionPublicationView(row);
}
