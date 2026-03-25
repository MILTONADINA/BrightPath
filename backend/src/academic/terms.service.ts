import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TermsService {
  constructor(private prisma: PrismaService) {}

  create(data: Prisma.termsCreateInput) {
    return this.prisma.terms.create({ data });
  }

  async findAll(userId: string, academicYearId?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    const where: Prisma.termsWhereInput = { tenant_id: user.tenant_id };
    if (academicYearId) {
      where.academic_year_id = academicYearId;
    }

    return this.prisma.terms.findMany({
      where,
      orderBy: { start_date: 'asc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const term = await this.prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!term) {
      throw new NotFoundException('Term not found');
    }
    return term;
  }

  async update(id: string, tenantId: string, data: Prisma.termsUpdateInput) {
    await this.findOne(id, tenantId);
    return this.prisma.terms.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.terms.delete({ where: { id } });
  }
}
