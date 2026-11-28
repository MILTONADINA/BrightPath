import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Files require accepted object ids (FR-026, BP-BLUEPRINT-0059-R03-AC-001): an
 * attachment is the id of a confirmed `file_records` row in the caller's tenant
 * AND leaf school, uploaded by the sender as a chat attachment, not deleted and
 * conclusively USABLE in the file lifecycle (BP-FILE-ATTACH-001: a rejected,
 * quarantined, expired, cross-tenant or cross-school object cannot attach; a
 * NULL school is never a wildcard). A URL, a path or an unconfirmed upload
 * intent is never accepted, and one unaccepted id refuses the whole message (no
 * partial attachment set). Shared by the record-boundaries message paths and the
 * conversation message path (features/feature-09 FR-025).
 */
export async function assertAcceptedAttachments(
  db: Pick<Prisma.TransactionClient, 'file_records'>,
  tenantId: string,
  senderId: string,
  fileIds: readonly string[] | undefined,
  organizationId: string,
): Promise<string[]> {
  const ids = [...new Set(fileIds ?? [])].sort();
  if (ids.length === 0) return [];
  if (!organizationId) throw notAccepted();
  const accepted = await db.file_records.findMany({
    where: {
      id: { in: ids },
      ...acceptableWhere({ tenantId, organizationId, senderId }),
    },
    select: { id: true },
    take: ids.length,
  });
  if (accepted.length !== ids.length) throw notAccepted();
  return ids;
}

export interface AcceptedAttachmentLink {
  tenantId: string;
  organizationId: string;
  senderId: string;
  fileIds: readonly string[];
}

/**
 * BP-FILE-ATTACH-001: links each accepted object to exactly one business record
 * inside that record's own transaction. The compare-and-set re-predicates the
 * acceptance rules plus "not yet linked", so an object already attached to
 * another record (a duplicate link) or one that left USABLE since acceptance
 * refuses the whole write and the transaction rolls back.
 */
export async function linkAcceptedAttachments(
  tx: Pick<Prisma.TransactionClient, 'file_records'>,
  link: AcceptedAttachmentLink | null,
  entityType: string,
  entityId: string,
): Promise<void> {
  const ids = [...new Set(link?.fileIds ?? [])];
  if (!link || ids.length === 0) return;
  if (!link.organizationId) throw notAccepted();
  const result = await tx.file_records.updateMany({
    where: {
      id: { in: ids },
      ...acceptableWhere(link),
      attached_entity_id: null,
    },
    data: {
      attached_entity_type: entityType,
      attached_entity_id: entityId,
      attached_by: link.senderId,
      attached_at: new Date(),
    },
  });
  if (result.count !== ids.length) throw notAccepted();
}

function acceptableWhere(scope: {
  tenantId: string;
  organizationId: string;
  senderId: string;
}) {
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    uploaded_by: scope.senderId,
    category: 'chat_attachment',
    deleted_at: null,
    // BP-FILE-ATTACH-001: only a scanned, USABLE object is attached; RESERVED,
    // QUARANTINED, SCAN_PENDING, REJECTED, EXPIRED, CLEANUP_PENDING, PURGED and
    // CONFLICT objects are refused like a missing id.
    lifecycle_state: 'USABLE',
  };
}

function notAccepted(): DomainException {
  return new DomainException(
    ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
    'An attachment is not an accepted file. Upload it again and retry.',
  );
}
