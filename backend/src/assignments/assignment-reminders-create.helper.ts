import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentReminderDto } from './dto/create-assignment-reminder.dto';

/** Hard per-assignment cap; equals the list page size so a list is complete. */
export const MAX_REMINDERS_PER_ASSIGNMENT = 100;

/**
 * INV-TRUTH-031 (bound at write time) + INV-TRUTH-004 + INV-CONC-001/030: listReminders returns one capped page, so
 * the per-assignment rule count is bounded at write time. The bound is
 * arbitrated by the database: the parent assignment row is locked
 * (tenant-predicated) in the same transaction that counts and inserts, so two
 * concurrent POSTs serialize and cannot both pass the count. A retried POST
 * is deduplicated before this runs: the route requires an Idempotency-Key
 * (assignment-idempotency-key.guard.ts) honoured by the global interceptor.
 */
export function createRemindersWithinCap(
  prisma: PrismaService,
  args: {
    tenantId: string;
    assignmentId: string;
    reminders: CreateAssignmentReminderDto[];
  },
) {
  const { tenantId, assignmentId, reminders } = args;
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id
      FROM lms_assignments
      WHERE id = ${assignmentId}::uuid
        AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
    if (!locked[0]) throw new NotFoundException('Assignment not found');
    const existing = await tx.assignment_reminders.count({
      where: {
        assignment_id: assignmentId,
        tenant_id: tenantId,
        deleted_at: null,
      },
    });
    if (existing + reminders.length > MAX_REMINDERS_PER_ASSIGNMENT) {
      throw new ConflictException(
        `An assignment may have at most ${MAX_REMINDERS_PER_ASSIGNMENT} reminder rules`,
      );
    }
    const created = [];
    for (const r of reminders) {
      created.push(
        await tx.assignment_reminders.create({
          data: {
            tenant_id: tenantId,
            assignment_id: assignmentId,
            reminder_type: r.reminder_type,
            days_offset: r.days_offset,
            message_template: r.message_template ?? null,
            is_enabled: r.is_enabled ?? true,
          },
        }),
      );
    }
    return created;
  });
}
