import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesHousesService {
  constructor(private prisma: PrismaService) {}

  // ── Houses ────────────────────────────────────────────────────────────
  async findHouses(tenantId: string) {
    return this.prisma.houses.findMany({
      where: { tenant_id: tenantId },
      include: { _count: { select: { student_house_assignments: true } } },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async createHouse(data: Prisma.housesUncheckedCreateInput) {
    return this.prisma.houses.create({ data });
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

  /**
   * Tenant guard for house-points writes. house_id arrives from the URL path
   * param and student_id from the request body; Prisma bypasses RLS, so each FK
   * only needs the row to exist in SOME tenant. Without this check a tenant-A
   * caller could award/deduct points against a tenant-B house_id + tenant-B
   * student_id — the row would be stamped tenant_id=A but reference foreign
   * rows, both poisoning tenant-A data and leaking the tenant-B student's full
   * PII later via getHousePointsHistory's include:{ students:true } join.
   * Confirm every referenced id belongs to the caller's tenant (404 on miss)
   * before the write, mirroring the sibling assignStudentToHouse (R7) FK guard.
   */
  private async assertHousePointsRefsInTenant(
    data: Prisma.house_pointsUncheckedCreateInput,
  ) {
    const house = await this.prisma.houses.findFirst({
      where: {
        id: data.house_id,
        tenant_id: data.tenant_id,
      },
      select: { id: true },
    });
    if (!house) throw new NotFoundException('House not found');

    if (data.student_id) {
      const student = await this.prisma.students.findFirst({
        where: {
          id: data.student_id,
          tenant_id: data.tenant_id,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!student) throw new NotFoundException('Student not found');
    }
  }

  async awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    await this.assertHousePointsRefsInTenant(data);
    return this.prisma.house_points.create({ data });
  }

  async deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    await this.assertHousePointsRefsInTenant(data);
    return this.prisma.house_points.create({
      data: { ...data, points: -data.points },
    });
  }

  async getHousePointsLeaderboard(tenantId: string, _academicYearId?: string) {
    const where: Prisma.house_pointsWhereInput = { tenant_id: tenantId };

    const points = await this.prisma.house_points.groupBy({
      by: ['house_id'],
      where,
      _sum: { points: true },
    });

    const houses = await this.prisma.houses.findMany({
      where: { tenant_id: tenantId },
      take: 100,
    });

    const leaderboard = houses.map((house) => ({
      house,
      totalPoints:
        points.find((p) => p.house_id === house.id)?._sum.points ?? 0,
    }));

    return leaderboard.sort(
      (a, b) => (b.totalPoints ?? 0) - (a.totalPoints ?? 0),
    );
  }

  async getHousePointsHistory(houseId: string, tenantId: string) {
    return this.prisma.house_points.findMany({
      where: { house_id: houseId, tenant_id: tenantId },
      include: { students: true },
      orderBy: { awarded_date: 'desc' },
      take: 50,
    });
  }
}
