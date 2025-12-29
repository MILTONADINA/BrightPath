import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TermsService {
  constructor(private prisma: PrismaService) {}

  create(data: Prisma.termsCreateInput) {
    return this.prisma.terms.create({ data });
  }

  findAll(academicYearId?: string) {
    const where = academicYearId ? { academic_year_id: academicYearId } : {};
    return this.prisma.terms.findMany({
      where,
      orderBy: { start_date: 'asc' },
    });
  }

  findOne(id: string) {
    return this.prisma.terms.findUnique({ where: { id } });
  }

  update(id: string, data: Prisma.termsUpdateInput) {
    return this.prisma.terms.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.terms.delete({ where: { id } });
  }
}
