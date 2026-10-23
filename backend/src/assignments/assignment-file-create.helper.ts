import { NotFoundException } from '@nestjs/common';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-CONC-001: `assignment_files.assignment_id` has no foreign key, so a
 * create that lands after the assignment hard-delete would leave an attachment
 * that removeAssignmentFile can never delete (it 404s on the missing parent).
 * The delete holds the assignment row FOR UPDATE and purges; this insert takes
 * the same tenant-predicated lock and writes in the same transaction, so it
 * either commits before the delete's purge (and is purged) or 404s after it.
 * The caller removes the already-stored object when this throws.
 */
export function createAssignmentFileLocked(
  prisma: PrismaService,
  args: {
    tenantId: string;
    assignmentId: string;
    userId: string;
    fileName: string;
    filePath: string;
    fileSize: number;
    mimeType: string;
  },
) {
  const { tenantId, assignmentId } = args;
  // The helper is a generic "lock the parent row, then run the guarded write".
  return deleteParentWithLockedGuard(
    prisma,
    'lms_assignments',
    assignmentId,
    tenantId,
    () => new NotFoundException('Assignment not found'),
    (tx) =>
      tx.assignment_files.create({
        data: {
          tenant_id: tenantId,
          assignment_id: assignmentId,
          file_name: args.fileName,
          file_path: args.filePath,
          file_size: args.fileSize,
          mime_type: args.mimeType,
          uploaded_by: args.userId,
        },
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      }),
  );
}
