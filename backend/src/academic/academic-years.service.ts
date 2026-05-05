import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AcademicYearsService {
  constructor(private prisma: PrismaService) {}

  create(data: Prisma.academic_yearsUncheckedCreateInput) {
    return this.prisma.academic_years.create({ data });
  }

  async findAll(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    return this.prisma.academic_years.findMany({
      where: { tenant_id: user.tenant_id },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const year = await this.prisma.academic_years.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!year) {
      throw new NotFoundException('Academic year not found');
    }
    return year;
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.academic_yearsUpdateInput,
  ) {
    await this.findOne(id, tenantId);
    return this.prisma.academic_years.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.academic_years.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
