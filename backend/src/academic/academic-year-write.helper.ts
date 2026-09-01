import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockAcademicParent,
  runAcademicSerialized,
} from './academic-parent-lock';

export function assertYearDatesValid(
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
): void {
  if (!start || !end) return;
  if (new Date(end) < new Date(start)) {
    throw new BadRequestException(
      'Academic year end date must not be before start date',
    );
  }
  if (new Date(start).getTime() === new Date(end).getTime()) {
    throw new BadRequestException(
      'Academic year start date must be before end date',
    );
  }
}

/** Keep the parent window and every tenant-owned child term consistent. */
export function updateAcademicYearSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.academic_yearsUpdateInput,
) {
  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(tx, 'academic_years', id, tenantId);
    const existing = await tx.academic_years.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Academic year not found');
    const start =
      data.start_date !== undefined
        ? (data.start_date as Date | string)
        : existing.start_date;
    const end =
      data.end_date !== undefined
        ? (data.end_date as Date | string)
        : existing.end_date;
    assertYearDatesValid(start, end);

    const excludedTerm =
      start && end
        ? await tx.terms.findFirst({
            where: {
              tenant_id: tenantId,
              academic_year_id: id,
              OR: [
                { start_date: { lt: new Date(start) } },
                { end_date: { gt: new Date(end) } },
              ],
            },
            select: { id: true, name: true },
          })
        : null;
    if (excludedTerm) {
      throw new ConflictException(
        `Academic year window excludes existing term: ${excludedTerm.name}`,
      );
    }

    if (data.is_current === true) {
      await tx.academic_years.updateMany({
        where: { tenant_id: tenantId, is_current: true, id: { not: id } },
        data: { is_current: false },
      });
    }
    return tx.academic_years.update({
      where: { id, tenant_id: tenantId },
      data,
    });
  });
}
