import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertAssignmentMutator } from './assignment-tenant-guard';
import { assertSubmissionFileMutationAllowed } from './assignment-submission-access.helper';

/**
 * AssignmentFilesService — soft/hard-delete attachments and reminders bound to
 * an assignment. Tenant is ALWAYS resolved from the caller's JWT.
 *
 * - assignment_files / submission_files have no `deleted_at` -> hard delete.
 * - assignment_reminders has `deleted_at` -> soft delete.
 */
@Injectable()
export class AssignmentFilesService {
  constructor(private readonly prisma: PrismaService) {}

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
      select: { id: true, assignment_id: true },
    });
    if (!file) {
      throw new NotFoundException('Assignment file not found');
    }
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: file.assignment_id, tenant_id: tenantId },
      select: { created_by: true },
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }
    assertAssignmentMutator(assignment.created_by, userId, roles);
    await this.prisma.assignment_files.deleteMany({
      where: { id: fileId, tenant_id: tenantId },
    });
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
      select: { id: true, submission_id: true },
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

    await this.prisma.submission_files.deleteMany({
      where: { id: fileId, tenant_id: tenantId },
    });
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
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: reminder.assignment_id, tenant_id: tenantId },
      select: { created_by: true },
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }
    assertAssignmentMutator(assignment.created_by, userId, roles);
    await this.prisma.assignment_reminders.updateMany({
      where: { id: reminderId, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    return { id: reminderId, deleted: true };
  }
}
