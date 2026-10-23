import {
  Injectable,
  BadRequestException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { assertSubmissionFileMutationAllowed } from './assignment-submission-access.helper';
import { removeAttachmentStorageObject } from './assignment-file-object-delete.helper';
import { authorizeAssignmentParent } from './assignment-parent-authz.helper';
import { requireAffectedRow } from './assignment-affected-row.helper';

/**
 * AssignmentFilesService — soft/hard-delete attachments and reminders bound to
 * an assignment. Tenant is ALWAYS resolved from the caller's JWT.
 *
 * - assignment_files / submission_files have no `deleted_at` -> hard delete.
 * - assignment_reminders has `deleted_at` -> soft delete.
 *
 * Attachment deletes destroy the STORAGE OBJECT before the metadata row: the
 * upload path hands out a `getPublicUrl` link from the shared `uploads` bucket,
 * so dropping only the row left the bytes serving at that already distributed
 * URL. See removeAttachmentStorageObject for the ordering/fail-closed rationale.
 */
@Injectable()
export class AssignmentFilesService {
  private readonly logger = new Logger(AssignmentFilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  /** Purge the stored bytes; throws (row kept) if they could not be removed. */
  private purgeObject(
    path: string | null | undefined,
    tenantId: string,
    fileId: string,
  ): Promise<void> {
    return removeAttachmentStorageObject({
      client: this.supabase.getClient(),
      logger: this.logger,
      path,
      tenantId,
      fileId,
    });
  }

  /** Resolve the caller's tenant from their user id (req.user.sub). */
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  /**
   * Hard-delete an assignment attachment (no deleted_at column).
   *
   * Object-level authz: the attachment inherits its parent assignment's
   * ownership, so only that assignment's owner (or a privileged role) may
   * destroy its files — mirrors removeReminder / the sibling
   * AssignmentRemindersService. Without this a plain teacher could permanently
   * delete ANOTHER teacher's attachment by tenant-scope alone.
   */
  async removeAssignmentFile(
    fileId: string,
    userId: string,
    roles?: string[],
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = await this.resolveTenantId(userId);
    const file = await this.prisma.assignment_files.findFirst({
      where: { id: fileId, tenant_id: tenantId },
      select: { id: true, assignment_id: true, file_path: true },
    });
    if (!file) {
      throw new NotFoundException('Assignment file not found');
    }
    await authorizeAssignmentParent(
      this.prisma,
      tenantId,
      file.assignment_id,
      userId,
      roles,
    );
    // Bytes first, row second — a public URL outlives the metadata row.
    await this.purgeObject(file.file_path, tenantId, fileId);
    await requireAffectedRow(
      this.prisma.assignment_files.deleteMany({
        where: {
          id: fileId,
          tenant_id: tenantId,
          assignment_id: file.assignment_id,
        },
      }),
      'Assignment file not found',
    );
    return { id: fileId, deleted: true };
  }

  /**
   * Hard-delete a submission attachment (no deleted_at column).
   *
   * Object-level authz: the Prisma DB role bypasses RLS, so tenant-scope alone
   * would let a STUDENT JWT permanently delete ANY classmate's submission
   * attachment by enumerated UUID. Students must own the parent submission and
   * cannot alter graded evidence. Staff pass the same assignment-owner/teaching
   * authorization used by grading and submission uploads. Ownership mismatches
   * throw 404 to avoid enumeration disclosure.
   */
  async removeSubmissionFile(
    fileId: string,
    userId: string,
    roles: string[] = [],
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = await this.resolveTenantId(userId);
    const file = await this.prisma.submission_files.findFirst({
      where: { id: fileId, tenant_id: tenantId },
      select: { id: true, submission_id: true, file_path: true },
    });
    if (!file) {
      throw new NotFoundException('Submission file not found');
    }

    await assertSubmissionFileMutationAllowed(this.prisma, {
      tenantId,
      userId,
      roles,
      submissionId: file.submission_id,
    });

    // Bytes first, row second — a public URL outlives the metadata row.
    await this.purgeObject(file.file_path, tenantId, fileId);
    await requireAffectedRow(
      this.prisma.submission_files.deleteMany({
        where: {
          id: fileId,
          tenant_id: tenantId,
          submission_id: file.submission_id,
        },
      }),
      'Submission file not found',
    );
    return { id: fileId, deleted: true };
  }

  /**
   * Soft-delete a configured assignment reminder (has deleted_at).
   *
   * Object-level authz: the reminder inherits its parent assignment's ownership,
   * so only that assignment's owner (or a privileged role) may delete its
   * reminder rules — mirrors createReminders / updateReminder on the sibling
   * AssignmentRemindersService. Without this a plain teacher could delete another
   * teacher's reminder rules by tenant-scope alone.
   */
  async removeReminder(
    reminderId: string,
    userId: string,
    roles?: string[],
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = await this.resolveTenantId(userId);
    const reminder = await this.prisma.assignment_reminders.findFirst({
      where: { id: reminderId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, assignment_id: true },
    });
    if (!reminder) {
      throw new NotFoundException('Assignment reminder not found');
    }
    await authorizeAssignmentParent(
      this.prisma,
      tenantId,
      reminder.assignment_id,
      userId,
      roles,
    );
    await requireAffectedRow(
      this.prisma.assignment_reminders.updateMany({
        where: {
          id: reminderId,
          tenant_id: tenantId,
          assignment_id: reminder.assignment_id,
          deleted_at: null,
        },
        data: { deleted_at: new Date() },
      }),
      'Assignment reminder not found',
    );
    return { id: reminderId, deleted: true };
  }
}
