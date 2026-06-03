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

  async awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.prisma.house_points.create({ data });
  }

  async deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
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
