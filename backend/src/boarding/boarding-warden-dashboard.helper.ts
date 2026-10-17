import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { liveStudentSql } from './boarding-live-student.sql';
import { boardingOrganizationScopeSql } from './boarding-organization-scope.helper';

const WARDEN_MIGRATION = PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP;

export function getWardenStats(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return requireAppliedSchema(
    'Boarding warden statistics',
    WARDEN_MIGRATION,
    async () => {
      const [stats] = await prisma.$queryRaw<
        Array<{
          hostels: bigint;
          capacity: bigint;
          occupancy: bigint;
          pending_requests: bigint;
        }>
      >(Prisma.sql`
      SELECT
        (SELECT count(*) FROM public.boarding_houses
           WHERE tenant_id = ${tenantId}::uuid
             ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}) AS hostels,
        (SELECT COALESCE(sum(capacity), 0) FROM public.boarding_houses
           WHERE tenant_id = ${tenantId}::uuid
             ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}) AS capacity,
        (SELECT count(*) FROM public.boarding_house_allocations a
           JOIN public.students s
             ON s.id = a.student_id
            AND s.organization_id = a.organization_id
            ${liveStudentSql('s', 'a')}
           JOIN public.boarding_houses h
             ON h.id = a.boarding_house_id
            AND h.tenant_id = a.tenant_id
            AND h.organization_id = a.organization_id
           JOIN public.academic_years y
             ON y.id = a.academic_year_id
            AND y.tenant_id = a.tenant_id
            AND y.is_current = true
           WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'active'
             ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}) AS occupancy,
        (SELECT count(*) FROM public.boarding_house_allocations a
           JOIN public.students s
             ON s.id = a.student_id
            AND s.organization_id = a.organization_id
            ${liveStudentSql('s', 'a')}
           JOIN public.boarding_houses h
             ON h.id = a.boarding_house_id
            AND h.tenant_id = a.tenant_id
            AND h.organization_id = a.organization_id
           JOIN public.academic_years y
             ON y.id = a.academic_year_id
            AND y.tenant_id = a.tenant_id
            AND y.is_current = true
           WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending'
             ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}) AS pending_requests
    `);
      return {
        hostels: Number(stats?.hostels ?? 0),
        capacity: Number(stats?.capacity ?? 0),
        occupancy: Number(stats?.occupancy ?? 0),
        pendingRequests: Number(stats?.pending_requests ?? 0),
      };
    },
  );
}

export function listWardenHouses(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return requireAppliedSchema('Boarding houses', WARDEN_MIGRATION, () =>
    prisma.$queryRaw(Prisma.sql`
      SELECT h.*,
        COALESCE(
          json_agg(json_build_object('id', a.id, 'status', a.status))
            FILTER (WHERE a.id IS NOT NULL), '[]'
        ) AS boarding_allocations
      FROM public.boarding_houses h
      LEFT JOIN public.boarding_house_allocations a
       ON a.boarding_house_id = h.id
       AND a.tenant_id = h.tenant_id
       AND a.organization_id = h.organization_id
       AND EXISTS (
         SELECT 1 FROM public.students s
         WHERE s.id = a.student_id
           AND s.organization_id = a.organization_id
           ${liveStudentSql('s', 'a')}
       )
       AND EXISTS (
         SELECT 1 FROM public.academic_years y
         WHERE y.id = a.academic_year_id
           AND y.tenant_id = a.tenant_id
           AND y.is_current = true
       )
      WHERE h.tenant_id = ${tenantId}::uuid
        ${boardingOrganizationScopeSql(Prisma.sql`h.organization_id`, scope)}
      GROUP BY h.id
      ORDER BY h.name ASC
      LIMIT 200
    `),
  );
}

export function listWardenAttendance(
  prisma: PrismaService,
  tenantId: string,
  limit: number,
  scope: ActorOrganizationScope,
) {
  const take = Math.min(Math.max(limit, 1), 100);
  return requireAppliedSchema('Boarding attendance', WARDEN_MIGRATION, () =>
    prisma.$queryRaw(Prisma.sql`
      SELECT a.*,
        json_build_object('first_name', s.first_name, 'last_name', s.last_name) AS students
      FROM public.hostel_attendance a
      JOIN public.students s
        ON s.id = a.student_id
       AND s.organization_id = a.organization_id
       ${liveStudentSql('s', 'a')}
      WHERE a.tenant_id = ${tenantId}::uuid
        ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}
      ORDER BY a.marked_at DESC
      LIMIT ${take}
    `),
  );
}

export function markWardenAttendance(
  prisma: PrismaService,
  tenantId: string,
  data: { student_id: string; date: string; status: string },
  scope: ActorOrganizationScope,
) {
  return requireAppliedSchema('Boarding attendance', WARDEN_MIGRATION, () =>
    prisma.$transaction(async (tx) => {
      // INV-CONC-030: lock and recheck the live, scoped student in the same
      // transaction as the upsert. A soft-delete that wins first is observed;
      // one that waits behind us cannot commit until this write commits.
      const [student] = await tx.$queryRaw<
        Array<{ id: string; organization_id: string }>
      >(Prisma.sql`
        SELECT id, organization_id FROM public.students
        WHERE id = ${data.student_id}::uuid
          AND tenant_id = ${tenantId}::uuid
          ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}
          AND deleted_at IS NULL
        FOR UPDATE
      `);
      if (!student) throw new NotFoundException('Student not found');

      const [row] = await tx.$queryRaw<
        Array<Record<string, unknown>>
      >(Prisma.sql`
        INSERT INTO public.hostel_attendance
          (tenant_id, organization_id, student_id, date, status)
        VALUES
          (${tenantId}::uuid, ${student.organization_id}::uuid,
           ${data.student_id}::uuid, ${data.date}::date, ${data.status})
        ON CONFLICT (tenant_id, student_id, date)
        DO UPDATE SET status = EXCLUDED.status,
          organization_id = EXCLUDED.organization_id, marked_at = now()
        RETURNING *
      `);
      return row;
    }),
  );
}
