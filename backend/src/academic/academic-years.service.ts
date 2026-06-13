import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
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
    // R9-10: academic_years has no deleted_at (hard-delete only) and its FKs
    // (terms.academic_year_id, student_enrollments.academic_year_id, ...) are
    // onDelete: Cascade — deleting a year cascade-wipes its terms, which in turn
    // cascade-wipe every grade for the period, defeating the grades soft-delete
    // invariant. Block the delete when dependent academic records exist.
    const [terms, enrollments, invoices] = await Promise.all([
      this.prisma.terms.count({
        where: { academic_year_id: id, tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.count({
        where: { academic_year_id: id, tenant_id: tenantId },
      }),
      this.prisma.invoices.count({
        where: { academic_year_id: id, tenant_id: tenantId },
      }),
    ]);
    const dependents = terms + enrollments + invoices;
    if (dependents > 0) {
      throw new ConflictException(
        `Cannot delete academic year: ${dependents} dependent record(s) (terms, enrollments or invoices) reference it. Remove those first.`,
      );
    }
    return this.prisma.academic_years.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
