import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Restrict house points to one academic year. Awards are not always stamped
 * with `academic_year_id`, so unstamped rows count when their award date falls
 * inside the (tenant-owned) year. A year outside the tenant is a 404.
 */
export async function housePointsYearWhere(
  prisma: PrismaService,
  tenantId: string,
  academicYearId?: string,
): Promise<Prisma.house_pointsWhereInput> {
  if (!academicYearId) return {};
  const year = await prisma.academic_years.findFirst({
    where: { id: academicYearId, tenant_id: tenantId },
    select: { id: true, start_date: true, end_date: true },
  });
  if (!year) throw new NotFoundException('Academic year not found');
  return {
    OR: [
      { academic_year_id: year.id },
      {
        academic_year_id: null,
        awarded_date: { gte: year.start_date, lte: year.end_date },
      },
    ],
  };
}
