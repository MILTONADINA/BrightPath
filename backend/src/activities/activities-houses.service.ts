import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export interface HouseCreateInput {
  tenant_id: string;
  name: string;
  color?: string;
  motto?: string;
  house_master_id?: string;
}

@Injectable()
export class ActivitiesHousesService {
  constructor(private prisma: PrismaService) {}

  // ── Houses ────────────────────────────────────────────────────────────
  async findHouses(tenantId: string, requestedOrganizationId?: string) {
    let organizationId = requestedOrganizationId;
    if (!organizationId) {
      const organizations = await this.prisma.organizations.findMany({
        where: { tenant_id: tenantId },
        select: { id: true },
        take: 2,
      });
      if (organizations.length !== 1) {
        throw new BadRequestException(
          'organization_id is required when listing houses for a multi-school tenant',
        );
      }
      organizationId = organizations[0].id;
    }
    // R70: student_house_assignments is one row PER (student, academic_year), and
    // assignStudentToHouse never sets is_active=false — so an unfiltered _count
    // accumulates EVERY member the house ever had across all years (a student who
    // moved houses still counts in the old one), inflating the roster yearly.
    // Count only the CURRENT year's active members (mirrors activities-core's
    // status-scoped _count).
    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: tenantId, is_current: true },
      select: { id: true },
    });
    return this.prisma.houses.findMany({
      where: { tenant_id: tenantId, organization_id: organizationId },
      include: {
        _count: {
          select: {
            student_house_assignments: {
              where: {
                is_active: true,
                ...(currentYear ? { academic_year_id: currentYear.id } : {}),
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  // R62-13: houses.organization_id is a required NOT-NULL FK with no default —
  // derive it from the caller's tenant (404 on miss) instead of trusting the
  // body (one portal caller literally sends `organization_id: 'current-org-id'`).
  // The houses FK is house_master_id (→staff), NOT patron_id (no such column on
  // houses) — validate it in-tenant since Prisma bypasses RLS. The old bare
  // `prisma.houses.create({ data })` + `as unknown` cast in the controller hid
  // the missing organization_id and the phantom patron_id column, so every
  // createHouse 500'd. Mirrors the round-51 createActivity fix.
  async createHouse(data: HouseCreateInput) {
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Organization not found for tenant');
    if (data.house_master_id) {
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: data.house_master_id,
          tenant_id: data.tenant_id,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('House master not found');
    }
    return this.prisma.houses.create({
      data: {
        tenant_id: data.tenant_id,
        organization_id: org.id,
        name: data.name,
        color: data.color ?? null,
        motto: data.motto ?? null,
        house_master_id: data.house_master_id ?? null,
      },
    });
  }

  async updateHouse(
    id: string,
    tenantId: string,
    data: Prisma.housesUncheckedUpdateInput,
  ) {
    const house = await this.prisma.houses.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!house) throw new NotFoundException('House not found');
    // Prisma bypasses RLS — if the update reassigns the house master, confirm
    // that staff belongs to the caller's tenant (mirrors createHouse) so a
    // cross-tenant staff id can't be linked.
    if (data.house_master_id) {
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: data.house_master_id as string,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('House master not found');
    }
    return this.prisma.houses.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async assignStudentToHouse(data: {
    studentId: string;
    houseId: string;
    academicYearId: string;
    tenantId: string;
  }) {
    // Tenant guard: the upsert match key (student_id, academic_year_id) is a
    // GLOBAL unique constraint (schema.prisma @@unique), and Prisma bypasses
    // RLS — so without verifying the referenced ids belong to the caller's
    // tenant, a tenant-A admin could send a tenant-B studentId + matching
    // academicYearId and hit B's row, overwriting its house via the update
    // branch. Confirm every referenced id is in the caller's tenant (404 on
    // miss) before the write, mirroring grades-tenant-guard scopeGradesToCaller.
    const [student, house, academicYear] = await Promise.all([
      this.prisma.students.findFirst({
        where: {
          id: data.studentId,
          tenant_id: data.tenantId,
          deleted_at: null,
        },
        select: { id: true },
      }),
      this.prisma.houses.findFirst({
        where: { id: data.houseId, tenant_id: data.tenantId },
        select: { id: true },
      }),
      this.prisma.academic_years.findFirst({
        where: { id: data.academicYearId, tenant_id: data.tenantId },
        select: { id: true },
      }),
    ]);
    if (!student) throw new NotFoundException('Student not found');
    if (!house) throw new NotFoundException('House not found');
    if (!academicYear) throw new NotFoundException('Academic year not found');

    return this.prisma.student_house_assignments.upsert({
      where: {
        student_id_academic_year_id: {
          student_id: data.studentId,
          academic_year_id: data.academicYearId,
        },
      },
      update: { house_id: data.houseId },
      create: {
        student_id: data.studentId,
        house_id: data.houseId,
        academic_year_id: data.academicYearId,
        tenant_id: data.tenantId,
      },
    });
  }
}
