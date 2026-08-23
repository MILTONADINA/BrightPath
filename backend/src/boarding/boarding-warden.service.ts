import { Injectable, NotFoundException } from '@nestjs/common';
import { liveStudentSql } from './boarding-live-student.sql';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * BoardingWardenService — backs the Warden Dashboard (/warden/dashboard) via
 * /boarding/warden/stats, /boarding/houses and /boarding/attendance (R5-05).
 * The backing tables (boarding_houses, boarding_house_allocations,
 * hostel_attendance) are created by
 * supabase/migrations/20260612030000_warden_dashboard.sql (owner-applied) and
 * are not yet in the Prisma schema, so these reads use parameterized $queryRaw.
 * tenant_id is always supplied by the controller from the JWT and bound as a
 * query parameter. Every query is tenant-scoped and row-bounded.
 */
@Injectable()
export class BoardingWardenService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(tenantId: string) {
    const [stats] = await this.prisma.$queryRaw<
      Array<{
        hostels: bigint;
        capacity: bigint;
        occupancy: bigint;
        pending_requests: bigint;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT count(*) FROM public.boarding_houses
           WHERE tenant_id = ${tenantId}::uuid) AS hostels,
        (SELECT COALESCE(sum(capacity), 0) FROM public.boarding_houses
           WHERE tenant_id = ${tenantId}::uuid) AS capacity,
        -- Student soft-delete and year rollover do not mutate this raw-SQL
        -- subsystem. Join live students/current year or withdrawn and prior-year
        -- rows keep occupying houses and pending slots on today's dashboard.
        (SELECT count(*) FROM public.boarding_house_allocations a
           JOIN public.students s
             ON s.id = a.student_id
            ${liveStudentSql('s', 'a')}
           JOIN public.academic_years y
             ON y.id = a.academic_year_id
            AND y.tenant_id = a.tenant_id
            AND y.is_current = true
           WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'active') AS occupancy,
        (SELECT count(*) FROM public.boarding_house_allocations a
           JOIN public.students s
             ON s.id = a.student_id
            ${liveStudentSql('s', 'a')}
           JOIN public.academic_years y
             ON y.id = a.academic_year_id
            AND y.tenant_id = a.tenant_id
            AND y.is_current = true
           WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending') AS pending_requests
    `);
    return {
      hostels: Number(stats?.hostels ?? 0),
      capacity: Number(stats?.capacity ?? 0),
      occupancy: Number(stats?.occupancy ?? 0),
      pendingRequests: Number(stats?.pending_requests ?? 0),
    };
  }

  async listHouses(tenantId: string) {
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT h.*,
        COALESCE(
          json_agg(json_build_object('id', a.id, 'status', a.status))
            FILTER (WHERE a.id IS NOT NULL), '[]'
        ) AS boarding_allocations
      FROM public.boarding_houses h
      LEFT JOIN public.boarding_house_allocations a
        ON a.boarding_house_id = h.id
       AND a.tenant_id = h.tenant_id
       AND EXISTS (
         SELECT 1 FROM public.students s
         WHERE s.id = a.student_id
           ${liveStudentSql('s', 'a')}
       )
       AND EXISTS (
         SELECT 1 FROM public.academic_years y
         WHERE y.id = a.academic_year_id
           AND y.tenant_id = a.tenant_id
           AND y.is_current = true
       )
      WHERE h.tenant_id = ${tenantId}::uuid
      GROUP BY h.id
      ORDER BY h.name ASC
      LIMIT 200
    `);
  }

  async listAttendance(tenantId: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100);
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT a.*,
        json_build_object('first_name', s.first_name, 'last_name', s.last_name) AS students
      FROM public.hostel_attendance a
      JOIN public.students s ON s.id = a.student_id ${liveStudentSql('s', 'a')}
      WHERE a.tenant_id = ${tenantId}::uuid
      ORDER BY a.marked_at DESC
      LIMIT ${take}
    `);
  }

  async markAttendance(
    tenantId: string,
    data: { student_id: string; date: string; status: string },
  ) {
    // Tenant-scope the target student before stamping a hostel-attendance row
    // against it. The DB role bypasses RLS, so a bare client student_id would
    // otherwise let a warden in tenant A record attendance against a tenant-B
    // student (cross-tenant write IDOR / referential corruption), mirroring
    // the assets-stores.createTransaction FK guard.
    const [student] = await this.prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT id FROM public.students
        WHERE id = ${data.student_id}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND deleted_at IS NULL
        LIMIT 1
      `,
    );
    if (!student) throw new NotFoundException('Student not found');

    // INV-CONC-001: the additive unique index makes this one statement the
    // database arbiter for double-taps and offline replays.
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        INSERT INTO public.hostel_attendance (tenant_id, student_id, date, status)
        VALUES (${tenantId}::uuid, ${data.student_id}::uuid, ${data.date}::date, ${data.status})
        ON CONFLICT (tenant_id, student_id, date)
        DO UPDATE SET status = EXCLUDED.status, marked_at = now()
        RETURNING *
      `,
    );
    return row;
  }
}
