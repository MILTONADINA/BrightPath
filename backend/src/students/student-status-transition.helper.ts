import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ENROLLED_STATUSES } from './enrollment-status';

interface StudentLifecycleState {
  id: string;
  tenant_id: string;
  current_status: string;
  withdrawal_date: Date | null;
  graduation_date: Date | null;
}

const TERMINAL_STUDENT_STATUSES = new Set([
  'withdrawn',
  'graduated',
  'transferred',
]);

async function compareAndSetStudentStatus(
  tx: Prisma.TransactionClient,
  existing: StudentLifecycleState,
  data: Prisma.studentsUpdateManyMutationInput,
) {
  const updated = await tx.students.updateMany({
    where: {
      id: existing.id,
      tenant_id: existing.tenant_id,
      current_status: existing.current_status,
      deleted_at: null,
    },
    data,
  });
  if (updated.count !== 1) {
    // The ownership pre-read went stale behind a competing lifecycle request.
    // Do not touch memberships based on a status that is no longer current.
    throw new ConflictException(
      'Student status changed concurrently; retry the request',
    );
  }
  const student = await tx.students.findFirst({
    where: {
      id: existing.id,
      tenant_id: existing.tenant_id,
      deleted_at: null,
    },
  });
  if (!student) {
    throw new ConflictException(
      'Student status changed concurrently; retry the request',
    );
  }
  return student;
}

/**
 * Keep the student master row and active memberships in one lifecycle state.
 *
 * `PATCH /students/:id/status` exposes withdrawn / graduated / transferred.
 * Updating only students.current_status leaves the live enrollment eligible for
 * rosters and attendance, and keeps a bed / bus seat occupied. Terminal status
 * changes therefore close only active memberships in the same transaction;
 * pre-existing terminal enrollment rows remain intact as academic history.
 */
export async function transitionStudentStatus(
  prisma: PrismaService,
  existing: StudentLifecycleState,
  status: string,
) {
  const currentStatus = status === 'enrolled' ? 'active' : status;
  const existingStatus =
    existing.current_status === 'enrolled' ? 'active' : existing.current_status;
  if (
    TERMINAL_STUDENT_STATUSES.has(existingStatus) &&
    existingStatus !== currentStatus
  ) {
    // A terminal enrollment has no live class row to reactivate. Updating only
    // the student master would show "active" while every roster stays closed;
    // changing one terminal outcome into another also rewrites lifecycle truth.
    throw new ConflictException(
      'Terminal student status cannot be changed; create a new enrollment',
    );
  }
  const enrollmentStatus = {
    withdrawn: 'withdrawn',
    graduated: 'completed',
    transferred: 'transferred',
  }[currentStatus];
  const now = new Date();
  if (!enrollmentStatus) {
    return prisma.$transaction((tx) =>
      compareAndSetStudentStatus(tx, existing, {
        current_status: currentStatus,
        updated_at: now,
      }),
    );
  }

  // withdrawal_date / deallocation_date / end_date are @db.Date columns.
  const localDay = await startOfTenantLocalDay(prisma, existing.tenant_id);
  // A same-terminal retry is allowed to heal a stray active membership, but it
  // must not make the learner appear to have withdrawn/graduated on retry day.
  const lifecycleDay =
    currentStatus === 'withdrawn'
      ? (existing.withdrawal_date ?? localDay)
      : currentStatus === 'graduated'
        ? (existing.graduation_date ?? localDay)
        : localDay;
  return prisma.$transaction(async (tx) => {
    const student = await compareAndSetStudentStatus(tx, existing, {
      current_status: currentStatus,
      ...(currentStatus === 'withdrawn' && {
        withdrawal_date: lifecycleDay,
      }),
      ...(currentStatus === 'graduated' && {
        graduation_date: lifecycleDay,
      }),
      updated_at: now,
    });
    await tx.student_enrollments.updateMany({
      where: {
        student_id: existing.id,
        tenant_id: existing.tenant_id,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
      data: {
        status: enrollmentStatus,
        ...(enrollmentStatus === 'completed' && {
          completion_date: lifecycleDay,
        }),
        updated_at: now,
      },
    });
    await tx.bed_allocations.updateMany({
      where: {
        student_id: existing.id,
        tenant_id: existing.tenant_id,
        status: 'occupied',
      },
      data: {
        status: 'vacated',
        deallocation_date: lifecycleDay,
        updated_at: now,
      },
    });
    await tx.transport_assignments.updateMany({
      where: {
        student_id: existing.id,
        tenant_id: existing.tenant_id,
        is_active: true,
      },
      data: { is_active: false, end_date: lifecycleDay, updated_at: now },
    });
    return student;
  });
}
