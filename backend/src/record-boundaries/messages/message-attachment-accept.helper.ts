import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Files require accepted object ids (FR-026, BP-BLUEPRINT-0059-R03-AC-001): an
 * attachment is the id of a confirmed `file_records` row in the caller's tenant,
 * uploaded by the sender as a chat attachment, not deleted and conclusively
 * USABLE in the file lifecycle (BP-FILE-ATTACH-001: a rejected, quarantined or
 * expired object cannot attach). A URL, a path or
 * an unconfirmed upload intent is never accepted, and one unaccepted id refuses
 * the whole message (no partial attachment set).
 */
export async function assertAcceptedAttachments(
  db: Pick<Prisma.TransactionClient, 'file_records'>,
  tenantId: string,
  senderId: string,
  fileIds: readonly string[] | undefined,
): Promise<string[]> {
  const ids = [...new Set(fileIds ?? [])].sort();
  if (ids.length === 0) return [];
  const accepted = await db.file_records.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      uploaded_by: senderId,
      category: 'chat_attachment',
      deleted_at: null,
      // BP-FILE-ATTACH-001: only a scanned, USABLE object is attached; RESERVED,
      // QUARANTINED, SCAN_PENDING, REJECTED, EXPIRED, CLEANUP_PENDING, PURGED and
      // CONFLICT objects are refused like a missing id.
      lifecycle_state: 'USABLE',
    },
    select: { id: true },
    take: ids.length,
  });
  if (accepted.length !== ids.length) {
    throw new DomainException(
      ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      'An attachment is not an accepted file. Upload it again and retry.',
    );
  }
  return ids;
}
