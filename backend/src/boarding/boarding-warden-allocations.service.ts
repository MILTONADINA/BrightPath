import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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
  async listPending(tenantId: string) {
    return this.prisma.$queryRaw(Prisma.sql`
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
        ON s.id = a.student_id AND s.deleted_at IS NULL
      WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending'
      ORDER BY a.created_at DESC
      LIMIT 100
    `);
  }

  /**
   * Create a pending boarding-house allocation. The student and boarding house
   * are tenant-scoped (the DB role bypasses RLS) so a warden cannot allocate a
   * foreign-tenant student into a foreign house — mirroring markAttendance's FK
   * guard. The row is stamped with the JWT tenant only.
   */
  async create(
    tenantId: string,
    data: {
      studentId: string;
      boardingHouseId: string;
      roomNumber?: string;
      academicYearId?: string;
    },
  ) {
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

    // R74: block a second active/pending allocation for the same student+year in
    // one statement (INSERT…WHERE NOT EXISTS) — without it a warden could allocate
    // an already-housed student again, over-consuming house capacity. 0 rows
    // inserted → the student is already allocated.
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        INSERT INTO public.boarding_house_allocations
          (tenant_id, student_id, boarding_house_id, room_number, status, academic_year_id)
        SELECT
          ${tenantId}::uuid,
          ${data.studentId}::uuid,
          ${data.boardingHouseId}::uuid,
          ${data.roomNumber ?? null},
          'pending',
          ${data.academicYearId ?? null}::uuid
        WHERE NOT EXISTS (
          SELECT 1 FROM public.boarding_house_allocations
          WHERE student_id = ${data.studentId}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND status IN ('pending', 'active')
            AND academic_year_id IS NOT DISTINCT FROM ${data.academicYearId ?? null}::uuid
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
    const approvedAt =
      target === 'active' ? Prisma.sql`now()` : Prisma.sql`approved_at`;
    // R66: enforce boarding_houses.capacity atomically on approval — the active
    // count must be BELOW capacity, checked inside the CAS WHERE so an approval
    // that would over-fill the house matches 0 rows (mirrors bed allocateBed).
    const [updated] = await this.prisma.$queryRaw<
      Array<Record<string, unknown>>
    >(
      Prisma.sql`
        UPDATE public.boarding_house_allocations a
        SET status = ${target}, approved_at = ${approvedAt}, updated_at = now()
        WHERE a.id = ${allocationId}::uuid
          AND a.tenant_id = ${tenantId}::uuid
          AND a.status = 'pending'
          AND (
            ${target} <> 'active'
            OR (
              -- R74: scope the capacity count to the SAME academic year as the
              -- request being approved. Counting active rows across ALL years
              -- (with no vacate path) meant a house filled permanently and could
              -- never be re-allocated in a new year.
              SELECT count(*) FROM public.boarding_house_allocations x
              WHERE x.boarding_house_id = a.boarding_house_id
                AND x.tenant_id = a.tenant_id
                AND x.status = 'active'
                AND x.academic_year_id IS NOT DISTINCT FROM a.academic_year_id
            ) < (
              SELECT h.capacity FROM public.boarding_houses h
              WHERE h.id = a.boarding_house_id
            )
          )
        RETURNING *
      `,
    );
    if (!updated) {
      // Distinguish an at-capacity rejection from a genuine not-found.
      if (target === 'active') {
        const [stillPending] = await this.prisma.$queryRaw<
          Array<{ id: string }>
        >(
          Prisma.sql`
            SELECT id FROM public.boarding_house_allocations
            WHERE id = ${allocationId}::uuid
              AND tenant_id = ${tenantId}::uuid
              AND status = 'pending'
          `,
        );
        if (stillPending) {
          throw new BadRequestException('Boarding house is at full capacity');
        }
      }
      throw new NotFoundException('Allocation not found');
    }
    return updated;
  }
}
