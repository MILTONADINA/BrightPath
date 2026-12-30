import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { TenancyLifecycleSchoolArchiveResponseDto } from './dto/school-archive.dto';
import { GROUP_ROOT_TYPE, type TopologyNode } from './school-move.helper';

/**
 * FR-013: the closed catalogue of NEW operations an archived school refuses.
 * Only operations the feature spec maps are listed (feature 36 edge cases:
 * a staff transfer into or out of an archived school is refused with
 * STAFF.TRANSFER.SCHOOL_ARCHIVED, read from `schools.archived_at`). Every
 * other path — reads, exports, reconciliation, history, recovery — stays
 * available. Adding an entry needs a spec row first (never by implication).
 */
export const SCHOOL_ARCHIVE_BLOCKED_OPERATIONS = [
  'STAFF_SCHOOL_TRANSFER',
] as const;

function archiveTopologyRefusal(reason: string): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_ARCHIVE_TOPOLOGY_INVALID,
    'This school cannot be archived here',
    { reason },
  );
}

/**
 * ADR-006 items 2-4: only a leaf school under a group root archives. A group
 * root is a container, and a standalone tenant's root leaf is the tenant's only
 * school; neither archive path is specified, so both are refused (deny by
 * default; feature 36 open question recorded with the integrator).
 */
export function assertArchivableLeaf(leaf: TopologyNode): void {
  if (leaf.type === GROUP_ROOT_TYPE)
    throw archiveTopologyRefusal('SUBJECT_IS_GROUP_ROOT');
  if (leaf.parent_organization_id === null) {
    throw archiveTopologyRefusal('SUBJECT_IS_STANDALONE_ROOT');
  }
}

/**
 * The leaf's single profile in the same tenant. An unpaired leaf is refused so
 * an archive never leaves the profile and the leaf scope incoherent.
 */
export async function loadPairedProfile(
  tx: Prisma.TransactionClient,
  tenantId: string,
  leafId: string,
): Promise<{ id: string; archived_at: Date | null }> {
  const profiles = await tx.schools.findMany({
    where: { organization_id: leafId, tenant_id: tenantId },
    select: { id: true, archived_at: true },
    take: 2,
  });
  if (profiles.length !== 1) {
    throw new DomainException(
      ErrorCode.SCHOOL_PAIR_CONFLICT,
      'The school profile pairing is not intact; nothing was archived',
    );
  }
  return profiles[0];
}

export function alreadyArchived(archivedAt: Date): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_ARCHIVE_CONFLICT,
    'This school is already archived',
    { archived_at: archivedAt.toISOString() },
  );
}

/**
 * ADR-006 item 8: the profile and the leaf scope change together. Both writes
 * are compare-and-set on "not yet archived" inside the caller's transaction,
 * set only the archive marker (no `is_active` flip, no delete, no cascade),
 * and any miss throws so the transaction rolls both back.
 */
export async function markPairArchived(
  tx: Prisma.TransactionClient,
  tenantId: string,
  leafId: string,
  schoolId: string,
  at: Date,
): Promise<void> {
  const profile = await tx.schools.updateMany({
    where: {
      id: schoolId,
      organization_id: leafId,
      tenant_id: tenantId,
      archived_at: null,
    },
    data: { archived_at: at, updated_at: at },
  });
  const scope = await tx.organizations.updateMany({
    where: { id: leafId, tenant_id: tenantId, archived_at: null },
    data: { archived_at: at, updated_at: at },
  });
  if (profile.count !== 1 || scope.count !== 1) {
    throw new DomainException(
      ErrorCode.SCHOOL_ARCHIVE_CONFLICT,
      'The school changed concurrently; nothing was archived. Reload and try again.',
    );
  }
}

/** A unique-violation names which constraint fired: intent reuse or a twin archive. */
export function archiveUniqueConflict(
  error: Prisma.PrismaClientKnownRequestError,
): DomainException {
  const target = JSON.stringify(error.meta?.target ?? '');
  if (target.includes('intent')) {
    return new DomainException(
      ErrorCode.LIFECYCLE_INTENT_CONFLICT,
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
  }
  return new DomainException(
    ErrorCode.SCHOOL_ARCHIVE_CONFLICT,
    'A concurrent archive of this school was recorded; reload to see it',
  );
}

interface ArchiveRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  school_id: string;
  reason: string;
  archived_at: Date;
  intent_id: string;
  actor_id: string;
}

export function projectArchive(
  row: ArchiveRow,
): TenancyLifecycleSchoolArchiveResponseDto {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    school_id: row.school_id,
    reason: row.reason,
    archived_at: row.archived_at,
    blocked_operations: [...SCHOOL_ARCHIVE_BLOCKED_OPERATIONS],
    intent_id: row.intent_id,
    actor_id: row.actor_id,
  };
}
