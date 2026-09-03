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
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import {
  assertSameBoardingOrganization,
  boardingOrganizationScopeSql,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

@Injectable()
export class BoardingWardenAllocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPending(
    tenantId: string,
    query: BoardingPageQuery = {},
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return requireAppliedSchema(
      'Boarding house allocations',
      PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
      async () => {
        const { limit, pageCursor } = boardingPageArgs(query);
        const boundary = !pageCursor
          ? Prisma.empty
          : pageCursor.inclusive
            ? Prisma.sql`AND (a.created_at, a.id) <= (
            SELECT created_at, id FROM public.boarding_house_allocations
            WHERE id = ${pageCursor.id}::uuid AND tenant_id = ${tenantId}::uuid
              ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}
          )`
            : Prisma.sql`AND (a.created_at, a.id) < (
            SELECT created_at, id FROM public.boarding_house_allocations
            WHERE id = ${pageCursor.id}::uuid AND tenant_id = ${tenantId}::uuid
              ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}
          )`;
        const [totalRow] = await this.prisma.$queryRaw<
          Array<{ total: bigint | number }>
        >(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM public.boarding_house_allocations a
      JOIN public.boarding_houses h
        ON h.id = a.boarding_house_id
       AND h.tenant_id = a.tenant_id
       AND h.organization_id = a.organization_id
      JOIN public.students s ON s.id = a.student_id
        AND s.organization_id = a.organization_id
        ${liveStudentSql('s', 'a')}
      JOIN public.academic_years y ON y.id = a.academic_year_id
        AND y.tenant_id = a.tenant_id AND y.is_current = true
      WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending'
        ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}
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
        ON h.id = a.boarding_house_id
       AND h.tenant_id = a.tenant_id
       AND h.organization_id = a.organization_id
      JOIN public.students s
        ON s.id = a.student_id
       AND s.tenant_id = a.tenant_id
       AND s.organization_id = a.organization_id
       ${liveStudentSql('s', 'a')}
      JOIN public.academic_years y
        ON y.id = a.academic_year_id
       AND y.tenant_id = a.tenant_id
       AND y.is_current = true
      WHERE a.tenant_id = ${tenantId}::uuid AND a.status = 'pending'
      ${boardingOrganizationScopeSql(Prisma.sql`a.organization_id`, scope)}
      ${boundary}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ${limit + 1}
    `);
        return boardingPage(rows, limit, Number(totalRow?.total ?? 0));
      },
    );
  }

  async create(
    tenantId: string,
    data: BoardingHouseAllocationInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return requireAppliedSchema(
      'Boarding house allocations',
      PENDING_MIGRATION.BOARDING_ORGANIZATION_OWNERSHIP,
      async () => {
        const [student] = await this.prisma.$queryRaw<
          Array<{ id: string; organization_id: string }>
        >(
          Prisma.sql`
        SELECT id, organization_id FROM public.students
        WHERE id = ${data.studentId}::uuid
          AND tenant_id = ${tenantId}::uuid
          ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}
          AND deleted_at IS NULL
        LIMIT 1
      `,
        );
        if (!student) throw new NotFoundException('Student not found');

        const [house] = await this.prisma.$queryRaw<
          Array<{ id: string; organization_id: string }>
        >(
          Prisma.sql`
        SELECT id, organization_id FROM public.boarding_houses
        WHERE id = ${data.boardingHouseId}::uuid
          AND tenant_id = ${tenantId}::uuid
          ${boardingOrganizationScopeSql(Prisma.sql`organization_id`, scope)}
        LIMIT 1
      `,
        );
        if (!house) throw new NotFoundException('Boarding house not found');
        assertSameBoardingOrganization(
          student.organization_id,
          house.organization_id,
        );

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
          organizationId: house.organization_id,
        });
      },
    );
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
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return transitionBoardingHouseAllocationAtomic(
      this.prisma,
      allocationId,
      tenantId,
      target,
      scope,
    );
  }
}
