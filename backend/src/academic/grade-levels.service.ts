import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class GradeLevelsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: Prisma.grade_levelsUncheckedCreateInput) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new Error('User not found or not associated with a tenant');
    }

    return this.prisma.grade_levels.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        // organization_id is optional in schema, accept from data if provided
      },
    });
  }

  async findAll(userId: string) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new Error('User not found or not associated with a tenant');
    }

    return this.prisma.grade_levels.findMany({
      where: {
        tenant_id: user.tenant_id,
      },
      orderBy: {
        level: 'asc',
      },
    });
  }

  findOne(id: string) {
    return this.prisma.grade_levels.findUnique({ where: { id } });
  }

  update(id: string, data: Prisma.grade_levelsUncheckedUpdateInput) {
    return this.prisma.grade_levels.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.grade_levels.delete({ where: { id } });
  }
}
