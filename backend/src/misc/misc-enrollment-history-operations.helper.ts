import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { openOnClass } from './enrollment-history-idempotency.helper';
import {
  ExitEnrollmentDto,
  RepeatEnrollmentDto,
  TransferEnrollmentDto,
} from './dto/misc-enrollment.dto';
import {
  authorizeEnrollmentHistoryTargets,
  ENROLLMENT_HISTORY_READ_ROLES,
  ENROLLMENT_HISTORY_WRITE_ROLES,
  lockEnrollmentHistoryTargets,
} from './misc-enrollment-history-scope.helper';

interface EnrollmentTargets {
  studentId?: string;
  classIds?: string[];
}

async function authorizedTransaction<T>(
  prisma: PrismaService,
  userId: string,
  capabilityRoles: readonly string[],
  targets: EnrollmentTargets,
  work: (tx: Prisma.TransactionClient, tenantId: string) => Promise<T>,
): Promise<T> {
  const authorization = await authorizeEnrollmentHistoryTargets(
    prisma,
    userId,
    capabilityRoles,
    targets,
  );
  return prisma.$transaction(async (tx) => {
    await lockEnrollmentHistoryTargets(tx, authorization, targets);
    return work(tx, authorization.tenantId);
  });
}

export function transferEnrollmentHistory(
  prisma: PrismaService,
  userId: string,
  dto: TransferEnrollmentDto,
) {
  const targets = {
    studentId: dto.student_id,
    classIds: [dto.from_class_id, dto.to_class_id],
  };
  return authorizedTransaction(
    prisma,
    userId,
    ENROLLMENT_HISTORY_WRITE_ROLES,
    targets,
    async (tx, tenantId) => {
      const now = dto.transfer_date ? new Date(dto.transfer_date) : new Date();
      await tx.enrollment_history.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.from_class_id,
          exited_at: null,
          deleted_at: null,
        },
        data: {
          exited_at: now,
          is_transfer: true,
          exit_reason: dto.exit_reason,
          updated_at: new Date(),
        },
      });
      const duplicate = await openOnClass(
        tx,
        tenantId,
        dto.student_id,
        dto.to_class_id,
      );
      if (duplicate) return duplicate;
      return tx.enrollment_history.create({
        data: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.to_class_id,
          enrolled_at: now,
          is_transfer: true,
          transfer_from_class_id: dto.from_class_id,
        },
      });
    },
  );
}

export function repeatEnrollmentHistory(
  prisma: PrismaService,
  userId: string,
  dto: RepeatEnrollmentDto,
) {
  const targets = { studentId: dto.student_id, classIds: [dto.class_id] };
  return authorizedTransaction(
    prisma,
    userId,
    ENROLLMENT_HISTORY_WRITE_ROLES,
    targets,
    async (tx, tenantId) => {
      const now = new Date();
      const duplicate = await openOnClass(
        tx,
        tenantId,
        dto.student_id,
        dto.class_id,
        true,
      );
      if (duplicate) return duplicate;
      await tx.enrollment_history.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.class_id,
          exited_at: null,
          deleted_at: null,
        },
        data: { exited_at: now, exit_reason: dto.exit_reason, updated_at: now },
      });
      return tx.enrollment_history.create({
        data: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.class_id,
          enrolled_at: now,
          is_repeat: true,
        },
      });
    },
  );
}

export function exitEnrollmentHistory(
  prisma: PrismaService,
  userId: string,
  dto: ExitEnrollmentDto,
) {
  const targets = { studentId: dto.student_id, classIds: [dto.class_id] };
  return authorizedTransaction(
    prisma,
    userId,
    ENROLLMENT_HISTORY_WRITE_ROLES,
    targets,
    async (tx, tenantId) => {
      const result = await tx.enrollment_history.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: dto.student_id,
          class_id: dto.class_id,
          exited_at: null,
          deleted_at: null,
        },
        data: {
          exited_at: dto.exit_date ? new Date(dto.exit_date) : new Date(),
          exit_reason: dto.exit_reason,
          updated_at: new Date(),
        },
      });
      if (result.count === 0) {
        throw new NotFoundException(
          'No open enrollment found for this student',
        );
      }
      return { success: true, exited: result.count };
    },
  );
}

export function enrollmentHistoryForStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
) {
  return authorizedTransaction(
    prisma,
    userId,
    ENROLLMENT_HISTORY_READ_ROLES,
    { studentId },
    (tx, tenantId) =>
      tx.enrollment_history.findMany({
        where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
        orderBy: { enrolled_at: 'desc' },
        take: 100,
      }),
  );
}

export function enrollmentHistoryForClass(
  prisma: PrismaService,
  userId: string,
  classId: string,
) {
  return authorizedTransaction(
    prisma,
    userId,
    ENROLLMENT_HISTORY_READ_ROLES,
    { classIds: [classId] },
    (tx, tenantId) =>
      tx.enrollment_history.findMany({
        where: { tenant_id: tenantId, class_id: classId, deleted_at: null },
        orderBy: { enrolled_at: 'desc' },
        take: 100,
      }),
  );
}

export function currentEnrollmentForStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
) {
  return authorizedTransaction(
    prisma,
    userId,
    ENROLLMENT_HISTORY_READ_ROLES,
    { studentId },
    (tx, tenantId) =>
      tx.enrollment_history.findFirst({
        where: {
          tenant_id: tenantId,
          student_id: studentId,
          exited_at: null,
          deleted_at: null,
        },
        orderBy: { enrolled_at: 'desc' },
      }),
  );
}
