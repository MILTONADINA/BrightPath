import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockCurrentBoardingAcademicYear } from './boarding-academic-year-lock.helper';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertSameBoardingOrganization,
  boardingBedAllocationWhere,
  boardingOrganizationScopeSql,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

export interface BedAllocationInput {
  studentId: string;
  roomId: string;
  bedNumber: string;
  startDate: Date;
  tenantId: string;
  organizationScope?: ActorOrganizationScope;
}

const SERIALIZABLE_ATTEMPTS = 3;

/**
 * R7-24: capacity recount + create must be atomic — Serializable isolation
 * aborts one of two racing allocations so the room cannot over-fill.
 *
 * Prisma reports that expected loser as P2034, which the global mapper leaves
 * as HTTP 500. Retry the rolled-back operation so it normally observes the
 * winner and returns "full capacity"; bound retries and return 409 if contention
 * persists instead of exposing an internal-server error.
 */
export async function allocateBedAtomic(
  prisma: PrismaService,
  data: BedAllocationInput,
  currentYear: { id: string },
) {
  const scope = data.organizationScope ?? TENANT_WIDE_BOARDING_SCOPE;
  let attempts = 0;
  for (;;) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          // The outer tenant guard can go stale if withdrawal commits during the
          // preflight reads. Lock/recheck here so no occupied row is inserted after
          // the withdrawal cascade has already finished.
          await lockLiveBoardingStudent(tx, data.studentId, data.tenantId);
          await lockCurrentBoardingAcademicYear(
            tx,
            currentYear.id,
            data.tenantId,
          );
          // Serialize allocation against room capacity/activity changes and
          // room/dormitory deletion. Re-read every policy field after locking;
          // the service preflight is deliberately not authoritative.
          const [lockedRoom] = await tx.$queryRaw<Array<{ id: string }>>(
            Prisma.sql`
              SELECT r.id
              FROM public.dormitory_rooms r
              JOIN public.dormitories d ON d.id = r.dormitory_id
              WHERE r.id = ${data.roomId}::uuid
                AND d.tenant_id = ${data.tenantId}::uuid
                ${boardingOrganizationScopeSql(Prisma.sql`d.organization_id`, scope)}
              FOR UPDATE OF r, d
            `,
          );
          if (!lockedRoom) throw new NotFoundException('Room not found');
          const room = await tx.dormitory_rooms.findFirst({
            where: {
              id: data.roomId,
              dormitories: { tenant_id: data.tenantId },
            },
            include: {
              dormitories: {
                select: {
                  gender_restriction: true,
                  organization_id: true,
                },
              },
            },
          });
          if (!room) throw new NotFoundException('Room not found');
          if (room.is_active === false) {
            throw new BadRequestException('Room is not active');
          }
          const student = await tx.students.findFirst({
            where: {
              id: data.studentId,
              ...boardingStudentWhere(data.tenantId, scope),
            },
            select: { gender: true, organization_id: true },
          });
          if (!student) throw new NotFoundException('Student not found');
          assertSameBoardingOrganization(
            student.organization_id,
            room.dormitories.organization_id,
          );
          const required = room.dormitories.gender_restriction
            ?.trim()
            .toLowerCase();
          if (required && required !== 'mixed') {
            if ((student.gender ?? '').trim().toLowerCase() !== required) {
              throw new BadRequestException(
                `Dormitory is restricted to ${required} students`,
              );
            }
          }
          // The service preflight can also go stale while another allocation
          // holds the student row. Recheck after our lock so a concurrent
          // double-submit cannot assign the student to a second occupied bed.
          const existing = await tx.bed_allocations.findFirst({
            where: {
              student_id: data.studentId,
              status: 'occupied',
              ...boardingBedAllocationWhere(data.tenantId, scope),
            },
            select: { id: true },
          });
          if (existing) {
            throw new BadRequestException(
              'Student already has an active bed allocation',
            );
          }
          const occupied = await tx.bed_allocations.count({
            where: {
              dormitory_room_id: data.roomId,
              status: 'occupied',
              ...boardingBedAllocationWhere(data.tenantId, scope),
            },
          });
          if (occupied >= (room.capacity ?? 0)) {
            throw new BadRequestException('Room is at full capacity');
          }
          return tx.bed_allocations.create({
            data: {
              student_id: data.studentId,
              dormitory_room_id: data.roomId,
              dormitory_id: room.dormitory_id,
              academic_year_id: currentYear.id,
              bed_number: data.bedNumber,
              allocation_date: data.startDate,
              status: 'occupied',
              tenant_id: data.tenantId,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      attempts += 1;
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034';
      if (!retryable) throw error;
      if (attempts >= SERIALIZABLE_ATTEMPTS) {
        throw new ConflictException(
          'Bed allocation changed concurrently; retry the request',
        );
      }
    }
  }
}
