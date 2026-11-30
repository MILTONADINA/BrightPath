import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import { currentDataGrantWhere } from './research-data-grant-lifetime.helper';
import {
  quarantineStateOf,
  type DraftObject,
  type PurposeGrant,
} from './research-draft-partition.helper';
import type { CreateResearchDraftDto } from './dto/university-research-drafts.dto';

/** The draft row as the service reads it. */
export interface DraftRow {
  id: string;
  project_id: string;
  version: number;
  parent_version: number | null;
  content_digest: string;
  quarantine_state: string;
  classification: string;
  retention_days: number;
}

/** A reader's view of a draft: the opaque object reference is never part of it. */
export interface DraftView {
  id: string;
  project_id: string;
  version: number;
  parent_version: number | null;
  content_digest: string;
  quarantine_state: string;
  classification: string;
  retention_days: number;
}

export function draftView(row: DraftRow): DraftView {
  return {
    id: row.id,
    project_id: row.project_id,
    version: row.version,
    parent_version: row.parent_version,
    content_digest: row.content_digest,
    quarantine_state: row.quarantine_state,
    classification: row.classification,
    retention_days: row.retention_days,
  };
}

/** Maps a stored draft onto the pure lineage and capability model. */
export function toDraftObject(row: DraftRow): DraftObject {
  return {
    objectId: row.id,
    projectId: row.project_id,
    version: row.version,
    parentVersion: row.parent_version,
    contentDigest: row.content_digest,
    quarantineState: quarantineStateOf(row.quarantine_state),
    classification: row.classification as DraftObject['classification'],
    retentionDays: row.retention_days,
  };
}

/** Digest of a revision as its intent first carried it; a replay must match it. */
export function draftDigest(
  projectId: string,
  dto: CreateResearchDraftDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.base_version ?? null,
        dto.content_digest,
        dto.object_ref,
        dto.classification,
        dto.retention_days,
        [...dto.subjects].sort(),
        [...(dto.site_ids ?? [])].sort(),
      ]),
    )
    .digest('hex');
}

/** Active purpose grants the holder has on this project, in the pure model's shape. */
export async function activeGrantsFor(
  prisma: PrismaService,
  tenantId: string,
  project: ResearchProjectInScope,
  holderUserId: string,
): Promise<PurposeGrant[]> {
  const rows = await prisma.research_data_grants.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: project.organizationId,
      project_id: project.id,
      holder_user_id: holderUserId,
      ...currentDataGrantWhere(new Date()),
    },
    select: { purpose: true },
    take: 10,
  });
  return rows.map((row) => ({
    purpose: row.purpose as PurposeGrant['purpose'],
    projectId: project.id,
    holderId: holderUserId,
    active: true,
  }));
}

/**
 * The supervisor relationship (FR-022): the caller's staff row in this school must
 * be the project's assigned supervisor. Returns that staff id, or denies.
 */
export async function assertAssignedSupervisor(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  project: ResearchProjectInScope,
): Promise<string> {
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      organization_id: project.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff || staff.id !== project.supervisorId)
    throw new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'Only the assigned supervisor may perform this action',
      { pendingDecision: 'supervisor relationship' },
    );
  return staff.id;
}

export function draftIntentConflict(): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_INTENT_CONFLICT,
    'This intent was already used for a different draft or grant',
  );
}

/** The draft, only inside the project and the school it was filed under; otherwise 404. */
export async function loadScopedDraft(
  prisma: PrismaService,
  tenantId: string,
  projectId: string,
  organizationId: string,
  draftId: string,
): Promise<DraftRow> {
  const draft = await prisma.research_draft_objects.findFirst({
    where: {
      id: draftId,
      tenant_id: tenantId,
      organization_id: organizationId,
      project_id: projectId,
    },
  });
  if (!draft)
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Draft not found');
  return draft;
}
