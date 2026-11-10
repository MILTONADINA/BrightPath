import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockCurrentBoardingAcademicYear } from './boarding-academic-year-lock.helper';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import {
  assertPlacementReview,
  requirePlacementPolicy,
} from './boarding-placement-policy.helper';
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
  /** Short placement reason (BP-BOARDING-PLACE-001); never welfare detail. */
  placementReason: string;
  /** Safeguarding or inclusive review note, required when the school policy asks for one. */
  safeguardingReviewNote?: string | null;
}

const SERIALIZABLE_ATTEMPTS = 3;

/** Typed placement refusal: the body carries a stable `code` for clients. */
export function notEligible(message: string) {
  return new BadRequestException({ code: 'NOT_ELIGIBLE', message });
}

export function bedTakenConflict() {
  return new ConflictException({
    code: 'BED_TAKEN',
    message: 'Bed is already occupied',
  });
}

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
              throw notEligible(
                `Dormitory is restricted to ${required} students`,
              );
            }
          }
          // BP-BOARDING-PLACE-001: a placement is made under the school's
          // configured policy (no default) and its review requirement.
          const policy = await requirePlacementPolicy(
            tx,
            data.tenantId,
            room.dormitories.organization_id,
          );
          assertPlacementReview(policy, data.safeguardingReviewNote);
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
            throw notEligible('Student already has an active bed allocation');
          }
          // BED_TAKEN: a live occupant holds this exact bed. The live-bed
          // unique index (uq_bed_allocations_live_bed) is the backstop.
          const bedTaken = await tx.bed_allocations.findFirst({
            where: {
              dormitory_room_id: data.roomId,
              bed_number: data.bedNumber,
              status: 'occupied',
              ...boardingBedAllocationWhere(data.tenantId, scope),
            },
            select: { id: true },
          });
          if (bedTaken) {
            throw bedTakenConflict();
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
              placement_reason: data.placementReason,
              placement_policy_version: policy.version,
              safeguarding_review_note: data.safeguardingReviewNote ?? null,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      attempts += 1;
      // The live-bed unique index is the database backstop for BED_TAKEN and
      // the live-student index for NOT_ELIGIBLE (one active bed per learner).
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        const target = JSON.stringify(error.meta?.target ?? '');
        if (error.code === 'P2002' && /bed_number|live_bed/.test(target)) {
          throw bedTakenConflict();
        }
        if (error.code === 'P2002' && /student_id|live_student/.test(target)) {
          throw notEligible('Student already has an active bed allocation');
        }
      }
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
