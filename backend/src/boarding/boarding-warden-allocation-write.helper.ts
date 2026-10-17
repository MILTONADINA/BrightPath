import { BadRequestException, NotFoundException } from '@nestjs/common';
import { liveStudentSql } from './boarding-live-student.sql';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockCurrentBoardingAcademicYear } from './boarding-academic-year-lock.helper';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import {
  boardingOrganizationScopeSql,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

export interface BoardingHouseAllocationInput {
  studentId: string;
  boardingHouseId: string;
  roomNumber?: string;
  academicYearId?: string;
}

export interface CanonicalBoardingHouseAllocationInput extends BoardingHouseAllocationInput {
  academicYearId: string;
  organizationId: string;
}

/**
 * R74: block a second active/pending allocation for the same student+year in
 * one statement (INSERT…WHERE NOT EXISTS) — without it a warden could allocate
 * an already-housed student again, over-consuming house capacity. 0 rows
 * inserted → the student is already allocated.
 *
 * The table has no unique constraint, so the statement alone is not safe under
 * concurrency: two requests can both observe NOT EXISTS and both insert. The
 * transaction-scoped natural-key lock makes the second request wait, then its
 * INSERT sees the first committed row and returns zero rows.
 */
export async function createBoardingHouseAllocationAtomic(
  prisma: PrismaService,
  tenantId: string,
  data: CanonicalBoardingHouseAllocationInput,
) {
  const lockKey = `boarding-house-student:${tenantId}:${data.studentId}:${data.academicYearId}`;
  return requireAppliedSchema(
    'Boarding house allocations',
    PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
    () =>
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
        );
        await lockLiveBoardingStudent(tx, data.studentId, tenantId);
        await lockCurrentBoardingAcademicYear(
          tx,
          data.academicYearId,
          tenantId,
        );
        const [row] = await tx.$queryRaw<Array<Record<string, unknown>>>(
          Prisma.sql`
        INSERT INTO public.boarding_house_allocations
          (tenant_id, organization_id, student_id, boarding_house_id,
           room_number, status, academic_year_id)
        SELECT
          ${tenantId}::uuid,
          ${data.organizationId}::uuid,
          ${data.studentId}::uuid,
          ${data.boardingHouseId}::uuid,
          ${data.roomNumber ?? null},
          'pending',
          ${data.academicYearId}::uuid
        FROM public.students boarding_student
        JOIN public.boarding_houses boarding_house
          ON boarding_house.id = ${data.boardingHouseId}::uuid
         AND boarding_house.tenant_id = ${tenantId}::uuid
         AND boarding_house.organization_id = ${data.organizationId}::uuid
        WHERE boarding_student.id = ${data.studentId}::uuid
          AND boarding_student.tenant_id = ${tenantId}::uuid
          AND boarding_student.organization_id = ${data.organizationId}::uuid
          AND boarding_student.deleted_at IS NULL
          AND NOT EXISTS (
          SELECT 1 FROM public.boarding_house_allocations
          WHERE student_id = ${data.studentId}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND organization_id = ${data.organizationId}::uuid
            AND status IN ('pending', 'active')
            AND academic_year_id = ${data.academicYearId}::uuid
        )
        RETURNING *
      `,
        );
        if (!row) {
          throw new BadRequestException(
            'Student already has a boarding-house allocation for this academic year',
          );
        }
        return row;
      }),
  );
}

/**
 * Approve (-> active) or reject a pending boarding-house allocation. The
 * UPDATE is an atomic compare-and-set scoped by tenant AND status='pending':
 * a foreign id or an already-processed request matches 0 rows, so two
 * concurrent approvals cannot both win. approved_at is stamped on approval.
 *
 * R66: enforce boarding_houses.capacity atomically on approval — the active
 * count must be BELOW capacity. The UPDATE predicate alone does not serialize
 * two different requests for the last slot: both can see the old count and
 * both become active. A house+year advisory lock makes their capacity checks
 * run one at a time, so the second request sees the first approval.
 */
export async function transitionBoardingHouseAllocationAtomic(
  prisma: PrismaService,
  allocationId: string,
  tenantId: string,
  target: 'active' | 'rejected',
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  return requireAppliedSchema(
    'Boarding house allocations',
    PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
    () =>
      prisma.$transaction(async (tx) => {
        const [candidate] = await tx.$queryRaw<
          Array<{
            boarding_house_id: string;
            academic_year_id: string;
            student_id: string;
            organization_id: string;
          }>
        >(
          Prisma.sql`
        SELECT a.boarding_house_id, a.academic_year_id, a.student_id,
               a.organization_id
        FROM public.boarding_house_allocations a
        JOIN public.boarding_houses h
          ON h.id = a.boarding_house_id
         AND h.tenant_id = a.tenant_id
         AND h.organization_id = a.organization_id
        JOIN public.students s
          ON s.id = a.student_id
         AND s.tenant_id = a.tenant_id
         AND s.organization_id = a.organization_id
         AND s.deleted_at IS NULL
        JOIN public.academic_years y
          ON y.id = a.academic_year_id
         AND y.tenant_id = a.tenant_id
         AND y.is_current = true
        WHERE a.id = ${allocationId}::uuid
          AND a.tenant_id = ${tenantId}::uuid
          ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}
          AND a.status = 'pending'
        LIMIT 1
      `,
        );
        if (!candidate) throw new NotFoundException('Allocation not found');

        const lockKey = `boarding-house-capacity:${tenantId}:${candidate.organization_id}:${candidate.boarding_house_id}:${candidate.academic_year_id ?? 'none'}`;
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
        );
        await lockLiveBoardingStudent(tx, candidate.student_id, tenantId);
        await lockCurrentBoardingAcademicYear(
          tx,
          candidate.academic_year_id,
          tenantId,
        );

        const approvedAt =
          target === 'active' ? Prisma.sql`now()` : Prisma.sql`approved_at`;
        const [updated] = await tx.$queryRaw<Array<Record<string, unknown>>>(
          Prisma.sql`
        UPDATE public.boarding_house_allocations a
        SET status = ${target}, approved_at = ${approvedAt}, updated_at = now()
        WHERE a.id = ${allocationId}::uuid
          AND a.tenant_id = ${tenantId}::uuid
          AND a.organization_id = ${candidate.organization_id}::uuid
          ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}
          AND a.status = 'pending'
          -- Recheck after waiting for the house lock. Otherwise a student
          -- withdrawn while this approval waits can reappear on the roster.
          AND EXISTS (
            SELECT 1 FROM public.students live_student
            WHERE live_student.id = a.student_id
              AND live_student.tenant_id = a.tenant_id
              AND live_student.organization_id = a.organization_id
              AND live_student.deleted_at IS NULL
          )
          -- Recheck current year after the house lock too. A rollover while
          -- approval waits must not activate a now-historical pending row.
          AND EXISTS (
            SELECT 1 FROM public.academic_years live_year
            WHERE live_year.id = a.academic_year_id
              AND live_year.tenant_id = a.tenant_id
              AND live_year.is_current = true
          )
          AND (
            ${target} <> 'active'
            OR (
              -- R74: scope the capacity count to the SAME academic year as the
              -- request being approved. Counting active rows across ALL years
              -- (with no vacate path) meant a house filled permanently and could
              -- never be re-allocated in a new year.
              SELECT count(*)
              FROM public.boarding_house_allocations x
              JOIN public.students s
                ON s.id = x.student_id
               AND s.organization_id = x.organization_id
               ${liveStudentSql('s', 'x')}
              WHERE x.boarding_house_id = a.boarding_house_id
                AND x.tenant_id = a.tenant_id
                AND x.organization_id = a.organization_id
                AND x.status = 'active'
                AND x.academic_year_id IS NOT DISTINCT FROM a.academic_year_id
            ) < (
              SELECT h.capacity FROM public.boarding_houses h
              WHERE h.id = a.boarding_house_id
                AND h.tenant_id = a.tenant_id
                AND h.organization_id = a.organization_id
            )
          )
        RETURNING *
      `,
        );
        if (!updated) {
          // Distinguish an at-capacity rejection from a genuine not-found.
          if (target === 'active') {
            const [stillPending] = await tx.$queryRaw<Array<{ id: string }>>(
              Prisma.sql`
            SELECT a.id FROM public.boarding_house_allocations a
            JOIN public.students s
              ON s.id = a.student_id
             AND s.tenant_id = a.tenant_id
             AND s.organization_id = a.organization_id
             AND s.deleted_at IS NULL
            JOIN public.academic_years y
              ON y.id = a.academic_year_id
             AND y.tenant_id = a.tenant_id
             AND y.is_current = true
            WHERE a.id = ${allocationId}::uuid
              AND a.tenant_id = ${tenantId}::uuid
              ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}
              AND a.status = 'pending'
          `,
            );
            if (stillPending) {
              throw new BadRequestException(
                'Boarding house is at full capacity',
              );
            }
          }
          throw new NotFoundException('Allocation not found');
        }
        return updated;
      }),
  );
}
