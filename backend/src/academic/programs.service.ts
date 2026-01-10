import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ProgramsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: Prisma.programsUncheckedCreateInput) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    // Get organization_id from the first organization in the tenant if not provided
    let organization_id = data.organization_id;
    if (!organization_id) {
      const org = await this.prisma.organizations.findFirst({
        where: { tenant_id: user.tenant_id },
        select: { id: true },
      });
      if (!org) {
        throw new BadRequestException(
          'Organization ID is required and could not be resolved.',
        );
      }
      organization_id = org.id;
    }

    return this.prisma.programs.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        organization_id: organization_id,
      },
    });
  }

  async findAll(userId: string) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    return this.prisma.programs.findMany({
      where: {
        tenant_id: user.tenant_id,
      },
      orderBy: {
        program_name: 'asc',
      },
    });
  }

  findOne(id: string) {
    return this.prisma.programs.findUnique({ where: { id } });
  }

  update(id: string, data: Prisma.programsUncheckedUpdateInput) {
    return this.prisma.programs.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.programs.delete({ where: { id } });
  }
}
