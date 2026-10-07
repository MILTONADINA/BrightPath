import { ConflictException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AttachmentStorageClient } from './assignment-file-object-delete.helper';
import {
  applyEvidenceRemoval,
  assignmentBinding,
  assignmentLegacyPrefix,
} from './assignment-evidence.helper';

/** Delegate surface this purge needs — satisfied by PrismaService and a tx. */
type AssignmentAttachmentClient = Pick<
  PrismaService,
  'assignment_files' | 'file_records'
>;

export interface PurgeAssignmentAttachmentsArgs {
  /** Prisma client OR an open transaction client — pass the tx to fail closed. */
  prisma: AssignmentAttachmentClient;
  client: AttachmentStorageClient;
  logger: Logger;
  assignmentId: string;
  /** Caller's tenant — every read, delete and storage key is scoped to it. */
  tenantId: string;
}

/**
 * Destroy every attachment belonging to an assignment: storage bytes first,
 * metadata rows second.
 *
 * Why the assignment hard-delete has to do this itself.
 * `assignment_files.assignment_id` carries NO foreign key. The baseline DDL
 * (prisma/migrations/0_baseline/migration.sql) constrains only
 * `assignment_files_tenant_id_fkey` and `assignment_files_uploaded_by_fkey`;
 * there is nothing pointing at `lms_assignments`, and the Prisma model declares
 * no relation either. So deleting the assignment neither cascades to the
 * attachments nor is restricted by them — the rows are simply left behind
 * pointing at a parent that no longer exists.
 *
 * That orphan state is terminal. The only API that can delete an attachment,
 * AssignmentFilesService.removeAssignmentFile, looks the parent assignment up
 * and throws 404 when it is missing, so an orphaned row can never be deleted
 * again. A legacy object lives in the shared `uploads` bucket and the retired
 * multipart writer handed it out as a getPublicUrl link, which would make
 * those bytes both unpurgeable and retrievable by anyone holding the URL; a
 * canonical record would stay bound to a row nobody can delete
 * (INV-STORAGE-006).
 *
 * Ordering and failure semantics match the course-materials precedent
 * (CourseMaterialsService.remove) and removeAttachmentStorageObject's contract:
 * bytes first so a mid-way failure leaves a row still pointing at the object
 * (visible and retryable) rather than an unreachable object, and fail closed so
 * "we could not remove the bytes" never reads as "the attachment is gone".
 *
 * Callers pass the OPEN TRANSACTION client. A throw from the storage purge then
 * rolls the whole delete back, so the assignment row, the attachment rows and
 * any surviving objects stay consistent and the operator can retry.
 *
 * Objects are removed one at a time because removeAttachmentStorageObject
 * re-validates each stored key against the tenant prefix before destroying it;
 * a batched remove() would either skip that check or destroy the safe keys in
 * the same call as a rejected one.
 */
/** Attachments one delete may purge while holding the assignment's row lock. */
const MAX_PURGEABLE_ATTACHMENTS = 100;

export async function purgeAssignmentAttachments(
  args: PurgeAssignmentAttachmentsArgs,
): Promise<number> {
  const { prisma, client, logger, assignmentId, tenantId } = args;

  const files = await prisma.assignment_files.findMany({
    // prisma-scan-allow-unbounded: must return EVERY attachment on the
    // assignment being deleted. A `take` would leave the remainder's objects in
    // the bucket with their rows gone — precisely the orphaning this purge
    // exists to prevent, and unrecoverable afterwards because
    // removeAssignmentFile 404s once the parent assignment is gone. Bounded in
    // practice by what one teacher attached to one assignment.
    where: { assignment_id: assignmentId, tenant_id: tenantId },
    select: { id: true, file_path: true },
  });

  // The purge runs inside the delete's row lock, so the work has to be
  // bounded — an unbounded run of network calls would blow the transaction
  // budget and roll the delete back after destroying some objects. In practice
  // an assignment carries a handful of attachments; this refuses the pathological
  // case with something the caller can act on instead of a timeout.
  if (files.length > MAX_PURGEABLE_ATTACHMENTS) {
    throw new ConflictException(
      `Cannot delete assignment: it carries ${files.length} attachments, more ` +
        `than the ${MAX_PURGEABLE_ATTACHMENTS} that can be purged in one ` +
        `transaction. Remove some attachments first.`,
    );
  }

  // INV-STORAGE-006: a bound canonical record is retired in this same
  // transaction (the retention reaper owns its bytes); a legacy object is
  // purged fail-closed; bytes behind any other key are never destroyed here.
  for (const file of files) {
    await applyEvidenceRemoval(
      prisma,
      { client, logger },
      {
        rowId: file.id,
        tenantId,
        key: file.file_path,
        binding: assignmentBinding(assignmentId),
        legacyPrefix: assignmentLegacyPrefix(tenantId, assignmentId),
      },
    );
  }

  const { count } = await prisma.assignment_files.deleteMany({
    where: { assignment_id: assignmentId, tenant_id: tenantId },
  });
  return count;
}
