import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AcademicYearsService {
  constructor(private prisma: PrismaService) {}

  create(data: Prisma.academic_yearsCreateInput) {
    return this.prisma.academic_years.create({ data });
  }

  findAll() {
    return this.prisma.academic_years.findMany({
      orderBy: { start_date: 'desc' },
    });
  }

  findOne(id: string) {
    return this.prisma.academic_years.findUnique({ where: { id } });
  }

  update(id: string, data: Prisma.academic_yearsUpdateInput) {
    return this.prisma.academic_years.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.academic_years.delete({ where: { id } });
  }
}
