import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TvetCompetencyService {
  constructor(private prisma: PrismaService) {}

  async createCompetencyUnit(
    data: Prisma.competency_unitsUncheckedCreateInput,
  ) {
    return this.prisma.competency_units.create({ data });
  }

  async findAllCompetencyUnits(
    tenantId: string,
    filters?: { programId?: string; level?: string; search?: string },
  ) {
    const where: Prisma.competency_unitsWhereInput = { tenant_id: tenantId };
    if (filters?.programId) where.program_id = filters.programId;
    if (filters?.level) where.level = parseInt(filters.level);
    if (filters?.search) {
      where.OR = [
        { unit_title: { contains: filters.search, mode: 'insensitive' } },
        { unit_code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.competency_units.findMany({
      where,
      include: { programs: true },
      orderBy: [{ level: 'asc' }, { unit_code: 'asc' }],
      take: 100,
    });
  }

  async findCompetencyUnitById(id: string, tenantId: string) {
    const unit = await this.prisma.competency_units.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        programs: true,
        competency_assessments: {
          include: { students: true },
          orderBy: { assessment_date: 'desc' },
        },
      },
    });
    if (!unit) throw new NotFoundException('Competency unit not found');
    return unit;
  }

  async updateCompetencyUnit(
    id: string,
    tenantId: string,
    data: Prisma.competency_unitsUncheckedUpdateInput,
  ) {
    await this.findCompetencyUnitById(id, tenantId);
    return this.prisma.competency_units.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteCompetencyUnit(id: string, tenantId: string) {
    await this.findCompetencyUnitById(id, tenantId);
    return this.prisma.competency_units.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
