import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertFeeStructureFksInTenant } from './fee-structure-fk-guard';

@Injectable()
export class FeeStructuresService {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    data: Prisma.fee_structuresUncheckedCreateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    await assertFeeStructureFksInTenant(this.prisma, user.tenant_id, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | null | undefined,
    });

    return this.prisma.fee_structures.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
      },
    });
  }

  async findAll(
    userId: string,
    academicYearId?: string,
    gradeLevelId?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return [];
    }

    const where: Prisma.fee_structuresWhereInput = {
      tenant_id: user.tenant_id,
    };

    if (academicYearId) {
      where.academic_year_id = academicYearId;
    }

    if (gradeLevelId) {
      where.OR = [{ grade_level_id: gradeLevelId }, { grade_level_id: null }];
    }

    // Default to active only? Frontend does .eq('is_active', true).
    where.is_active = true;

    return this.prisma.fee_structures.findMany({
      where,
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        grade_levels: true,
      },
    });
  }

  async findOne(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return null;
    }

    return this.prisma.fee_structures.findUnique({
      where: { id, tenant_id: user.tenant_id },
      include: {
        grade_levels: true,
      },
    });
  }

  async update(
    userId: string,
    id: string,
    data: Prisma.fee_structuresUncheckedUpdateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    await assertFeeStructureFksInTenant(this.prisma, user.tenant_id, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | null | undefined,
    });

    return this.prisma.fee_structures.update({
      where: { id, tenant_id: user.tenant_id },
      data,
    });
  }

  async remove(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    return this.prisma.fee_structures.update({
      where: { id, tenant_id: user.tenant_id },
      data: { is_active: false },
    });
  }
}
