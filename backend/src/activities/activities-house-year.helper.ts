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

/**
 * The academic year a new award belongs to: the caller-supplied one, else the
 * tenant's year whose [start_date, end_date] contains the award date (today
 * when unset). Stamping new rows makes the leaderboard year filter exact for
 * them; only legacy unstamped rows fall back to the date window above.
 */
export async function stampedHousePoints<
  D extends Prisma.house_pointsUncheckedCreateInput,
>(
  client: Pick<Prisma.TransactionClient, 'academic_years'>,
  data: D,
  points: number,
): Promise<D> {
  if (data.academic_year_id) return { ...data, points };
  const awarded = data.awarded_date ? new Date(data.awarded_date) : new Date();
  const year = await client.academic_years.findFirst({
    where: {
      tenant_id: data.tenant_id,
      start_date: { lte: awarded },
      end_date: { gte: awarded },
    },
    orderBy: { start_date: 'desc' },
    select: { id: true },
  });
  return { ...data, points, academic_year_id: year?.id ?? null };
}
