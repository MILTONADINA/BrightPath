import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAssignmentReminderDto,
  UpdateAssignmentReminderDto,
} from './dto/create-assignment-reminder.dto';
import { assertCanGradeAssignment } from './assignment-grade-authz';

/** Hard per-assignment cap; equals the list page size so a list is complete. */
export const MAX_REMINDERS_PER_ASSIGNMENT = 100;

/**
 * AssignmentRemindersService — list / create / update the reminder rules bound
 * to an assignment. Tenant is ALWAYS resolved from the caller's JWT
 * (req.user.sub → profiles.tenant_id), never from the request body.
 *
 * Prisma bypasses RLS, so every read filters tenant_id + deleted_at:null and
 * every client-supplied id (assignment / reminder) is asserted in-tenant before
 * use; a cross-tenant id surfaces as 404 to avoid enumeration disclosure.
 */
@Injectable()
export class AssignmentRemindersService {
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

  /** Assert the assignment exists in the caller's tenant (404 otherwise). */
  private async assertAssignmentInTenant(
    assignmentId: string,
    tenantId: string,
  ): Promise<{
    created_by: string | null;
    class_id: string | null;
    subject_id: string | null;
  }> {
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: { id: true, created_by: true, class_id: true, subject_id: true },
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }
    return assignment;
  }

  /** List reminder rules for one assignment, tenant-scoped, newest first. */
  async listReminders(
    assignmentId: string,
    userId: string,
    roles: string[] = [],
  ) {
    const tenantId = await this.resolveTenantId(userId);
    const assignment = await this.assertAssignmentInTenant(
      assignmentId,
      tenantId,
    );
    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment,
      userId,
      roles,
    });
    return this.prisma.assignment_reminders.findMany({
      where: {
        assignment_id: assignmentId,
        tenant_id: tenantId,
        deleted_at: null,
      },
      orderBy: { created_at: 'asc' },
      take: MAX_REMINDERS_PER_ASSIGNMENT,
    });
  }

  /** Create one-or-more reminder rules for an assignment (server-set tenant). */
  async createReminders(
    assignmentId: string,
    reminders: CreateAssignmentReminderDto[],
    userId: string,
    roles?: string[],
  ) {
    const tenantId = await this.resolveTenantId(userId);
    const assignment = await this.assertAssignmentInTenant(
      assignmentId,
      tenantId,
    );
    // Object-level authz: only the assignment's owner (or a privileged role) may
    // manage its reminder rules — mirrors assertAssignmentMutator on the parent.
    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment,
      userId,
      roles,
    });
    // INV-TRUTH-004: listReminders returns one capped page, so the per-assignment
    // rule count is bounded at write time and the list is always complete.
    const existing = await this.prisma.assignment_reminders.count({
      where: {
        assignment_id: assignmentId,
        tenant_id: tenantId,
        deleted_at: null,
      },
    });
    if (existing + reminders.length > MAX_REMINDERS_PER_ASSIGNMENT) {
      throw new BadRequestException(
        `An assignment may have at most ${MAX_REMINDERS_PER_ASSIGNMENT} reminder rules`,
      );
    }
    const created = await this.prisma.$transaction(
      reminders.map((r) =>
        this.prisma.assignment_reminders.create({
          data: {
            tenant_id: tenantId,
            assignment_id: assignmentId,
            reminder_type: r.reminder_type,
            days_offset: r.days_offset,
            message_template: r.message_template ?? null,
            is_enabled: r.is_enabled ?? true,
          },
        }),
      ),
    );
    return created;
  }

  /** Update one reminder rule after asserting it is in the caller's tenant. */
  async updateReminder(
    reminderId: string,
    updates: UpdateAssignmentReminderDto,
    userId: string,
    roles?: string[],
  ) {
    const tenantId = await this.resolveTenantId(userId);
    const reminder = await this.prisma.assignment_reminders.findFirst({
      where: { id: reminderId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, assignment_id: true },
    });
    if (!reminder) {
      throw new NotFoundException('Assignment reminder not found');
    }
    // Only the parent assignment's owner (or a privileged role) may alter its
    // reminder rules — the reminder inherits the assignment's ownership.
    const assignment = await this.assertAssignmentInTenant(
      reminder.assignment_id,
      tenantId,
    );
    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment,
      userId,
      roles,
    });
    return this.prisma.assignment_reminders.update({
      where: {
        id: reminderId,
        tenant_id: tenantId,
        assignment_id: reminder.assignment_id,
      },
      data: {
        ...(updates.reminder_type !== undefined && {
          reminder_type: updates.reminder_type,
        }),
        ...(updates.days_offset !== undefined && {
          days_offset: updates.days_offset,
        }),
        ...(updates.message_template !== undefined && {
          message_template: updates.message_template,
        }),
        ...(updates.is_enabled !== undefined && {
          is_enabled: updates.is_enabled,
        }),
      },
    });
  }
}
