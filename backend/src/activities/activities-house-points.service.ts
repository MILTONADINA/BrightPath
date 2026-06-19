import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

@Injectable()
export class ActivitiesHousePointsService {
  constructor(private prisma: PrismaService) {}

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
    // PII clamp: the points-history feed renders only the student name/admission
    // — NEVER project date_of_birth / national_id / guardian_* / address.
    return this.prisma.house_points.findMany({
      where: { house_id: houseId, tenant_id: tenantId },
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      orderBy: { awarded_date: 'desc' },
      take: 50,
    });
  }
}
