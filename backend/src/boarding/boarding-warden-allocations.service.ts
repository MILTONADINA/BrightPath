import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { liveStudentSql } from './boarding-live-student.sql';
import {
  BoardingHouseAllocationInput,
  createBoardingHouseAllocationAtomic,
  transitionBoardingHouseAllocationAtomic,
} from './boarding-warden-allocation-write.helper';
import {
  BoardingPageQuery,
  boardingPage,
  boardingPageArgs,
} from './boarding-list-pagination.helper';

/**
 * BoardingWardenAllocationsService — warden-subsystem allocation lifecycle on
 * the boarding_house_allocations table (house-level), distinct from the
 * dormitory bed_allocations subsystem (dormitory_rooms/bed_allocations). Split
 * out of BoardingWardenService to keep each file under the 200-line limit.
 *
 * The backing table (boarding_house_allocations) is created by
 * supabase/migrations/20260612030000_warden_dashboard.sql (owner-applied) and is
 * not yet in the Prisma schema, so these use parameterized $queryRaw. tenant_id
 * is always supplied by the controller from the JWT and bound as a parameter.
 */
@Injectable()
export class BoardingWardenAllocationsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List pending boarding-house allocation requests for the warden's
   * pending-requests tab. Joins boarding_houses (house name) and students
   * (identity fields only — never the full PII row). Tenant-scoped + row-bounded.
   */
  async listPending(tenantId: string, query: BoardingPageQuery = {}) {
    const { limit, pageCursor } = boardingPageArgs(query);
    const boundary = !pageCursor
      ? Prisma.empty
      : pageCursor.inclusive
        ? Prisma.sql`AND (a.created_at, a.id) <= (
            SELECT created_at, id FROM public.boarding_house_allocations
            WHERE id = ${pageCursor.id}::uuid AND tenant_id = ${tenantId}::uuid
          )`
        : Prisma.sql`AND (a.created_at, a.id) < (
            SELECT created_at, id FROM public.boarding_house_allocations
            WHERE id = ${pageCursor.id}::uuid AND tenant_id = ${tenantId}::uuid
          )`;
    const [totalRow] = await this.prisma.$queryRaw<
      Array<{ total: bigint | number }>
    >(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM public.boarding_house_allocations a
      JOIN public.students s ON s.id = a.student_id
        ${liveStudentSql('s', 'a')}
      JOIN public.academic_years y ON y.id = a.academic_year_id
        AND y.tenant_id = a.tenant_id AND y.is_current = true
      WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending'
    `);
    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; created_at: Date } & Record<string, unknown>>
    >(Prisma.sql`
      SELECT a.*,
        json_build_object('name', h.name) AS boarding_houses,
        json_build_object(
          'first_name', s.first_name,
          'last_name', s.last_name,
          'admission_number', s.admission_number
        ) AS students
      FROM public.boarding_house_allocations a
      JOIN public.boarding_houses h
        ON h.id = a.boarding_house_id AND h.tenant_id = a.tenant_id
      JOIN public.students s
        ON s.id = a.student_id
       AND s.tenant_id = a.tenant_id
       ${liveStudentSql('s', 'a')}
      JOIN public.academic_years y
        ON y.id = a.academic_year_id
       AND y.tenant_id = a.tenant_id
       AND y.is_current = true
      WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending'
      ${boundary}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ${limit + 1}
    `);
    return boardingPage(rows, limit, Number(totalRow?.total ?? 0));
  }

  /**
   * Create a pending boarding-house allocation. The student and boarding house
   * are tenant-scoped (the DB role bypasses RLS) so a warden cannot allocate a
   * foreign-tenant student into a foreign house — mirroring markAttendance's FK
   * guard. The row is stamped with the JWT tenant only.
   */
  async create(tenantId: string, data: BoardingHouseAllocationInput) {
    const [student] = await this.prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT id FROM public.students
        WHERE id = ${data.studentId}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND deleted_at IS NULL
        LIMIT 1
      `,
    );
    if (!student) throw new NotFoundException('Student not found');

    const [house] = await this.prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT id FROM public.boarding_houses
        WHERE id = ${data.boardingHouseId}::uuid
          AND tenant_id = ${tenantId}::uuid
        LIMIT 1
      `,
    );
    if (!house) throw new NotFoundException('Boarding house not found');

    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: tenantId, is_current: true },
      select: { id: true },
    });
    if (!currentYear) {
      throw new BadRequestException(
        'No current academic year found for tenant',
      );
    }
    if (data.academicYearId && data.academicYearId !== currentYear.id) {
      // The raw table has no academic-year FK. Accepting an arbitrary UUID lets
      // one student bypass the per-year duplicate guard and partitions capacity
      // into a fake year, so allocation always uses the tenant's current year.
      throw new BadRequestException(
        "Academic year must be the tenant's current academic year",
      );
    }

    return createBoardingHouseAllocationAtomic(this.prisma, tenantId, {
      ...data,
      academicYearId: currentYear.id,
    });
  }

  /**
   * Approve (-> active) or reject a pending boarding-house allocation. The
   * UPDATE is an atomic compare-and-set scoped by tenant AND status='pending':
   * a foreign id or an already-processed request matches 0 rows, so two
   * concurrent approvals cannot both win. approved_at is stamped on approval.
   */
  async transition(
    allocationId: string,
    tenantId: string,
    target: 'active' | 'rejected',
  ) {
    return transitionBoardingHouseAllocationAtomic(
      this.prisma,
      allocationId,
      tenantId,
      target,
    );
  }
}
