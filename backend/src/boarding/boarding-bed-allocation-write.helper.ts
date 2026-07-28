import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockCurrentBoardingAcademicYear } from './boarding-academic-year-lock.helper';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';

export interface BedAllocationInput {
  studentId: string;
  roomId: string;
  bedNumber: string;
  startDate: Date;
  tenantId: string;
}

interface AllocatableRoom {
  capacity: number | null;
  dormitory_id: string;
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
  room: AllocatableRoom,
  currentYear: { id: string },
) {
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
          // The service preflight can also go stale while another allocation
          // holds the student row. Recheck after our lock so a concurrent
          // double-submit cannot assign the student to a second occupied bed.
          const existing = await tx.bed_allocations.findFirst({
            where: {
              student_id: data.studentId,
              status: 'occupied',
              tenant_id: data.tenantId,
            },
            select: { id: true },
          });
          if (existing) {
            throw new BadRequestException(
              'Student already has an active bed allocation',
            );
          }
          const occupied = await tx.bed_allocations.count({
            where: { dormitory_room_id: data.roomId, status: 'occupied' },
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
