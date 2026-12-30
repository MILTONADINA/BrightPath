import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { refuseDerivedRow } from '../common/academic-derived-row.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  academicCalendarDate,
  optionalAcademicCalendarDate,
} from './academic-calendar-day.helper';
import {
  AcademicTransaction,
  lockAcademicParent,
  runAcademicSerialized,
} from './academic-parent-lock';

type YearWindow = { start_date: Date; end_date: Date };

function assertTermDatesValid(
  start: Date | string,
  end: Date | string,
  year: YearWindow,
): void {
  const termStart = new Date(start);
  const termEnd = new Date(end);
  if (termStart >= termEnd) {
    throw new BadRequestException('Term start date must be before end date');
  }
  if (termStart < year.start_date || termEnd > year.end_date) {
    throw new BadRequestException('Term dates must be within academic year');
  }
}

async function rejectOverlap(
  tx: AcademicTransaction,
  tenantId: string,
  yearId: string,
  start: Date,
  end: Date,
  excludeId?: string,
): Promise<void> {
  const overlap = await tx.terms.findFirst({
    where: {
      academic_year_id: yearId,
      tenant_id: tenantId,
      retired_at: null,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      AND: [{ start_date: { lte: end } }, { end_date: { gte: start } }],
    },
  });
  if (overlap) {
    throw new ConflictException(
      `Term overlaps with existing term: ${overlap.name}`,
    );
  }
}

export function createTermSafely(
  prisma: PrismaService,
  input: Prisma.termsUncheckedCreateInput,
) {
  // INV-TIME-008: validate and store the calendar day written, not a shifted one.
  const data = {
    ...input,
    start_date: optionalAcademicCalendarDate(input.start_date, 'start_date'),
    end_date: optionalAcademicCalendarDate(input.end_date, 'end_date'),
  };
  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(
      tx,
      'academic_years',
      data.academic_year_id,
      data.tenant_id,
    );
    const year = await tx.academic_years.findFirst({
      where: { id: data.academic_year_id, tenant_id: data.tenant_id },
    });
    if (!year) throw new NotFoundException('Academic year not found');
    const start = new Date(data.start_date);
    const end = new Date(data.end_date);
    assertTermDatesValid(start, end, year);
    await rejectOverlap(tx, data.tenant_id, data.academic_year_id, start, end);
    if (data.is_current === true) {
      await tx.terms.updateMany({
        where: { tenant_id: data.tenant_id, is_current: true },
        data: { is_current: false },
      });
    }
    return tx.terms.create({ data });
  });
}

export async function updateTermSafely(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  input: Prisma.termsUpdateInput,
) {
  // INV-TIME-008: same calendar-day authority as create; absent bounds stay absent.
  const data: Prisma.termsUpdateInput = {
    ...input,
    ...(input.start_date && {
      start_date: academicCalendarDate(
        input.start_date as string,
        'start_date',
      ),
    }),
    ...(input.end_date && {
      end_date: academicCalendarDate(input.end_date as string, 'end_date'),
    }),
  };
  const snapshot = await prisma.terms.findFirst({
    where: { id, tenant_id: tenantId },
    select: { academic_year_id: true },
  });
  if (!snapshot) throw new NotFoundException('Term not found');

  return runAcademicSerialized(prisma, async (tx) => {
    await lockAcademicParent(
      tx,
      'academic_years',
      snapshot.academic_year_id,
      tenantId,
    );
    await lockAcademicParent(tx, 'terms', id, tenantId);
    const existing = await tx.terms.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Term not found');
    refuseDerivedRow(existing.source_calendar_organization_id);
    const year = await tx.academic_years.findFirst({
      where: { id: existing.academic_year_id, tenant_id: tenantId },
    });
    if (!year) throw new NotFoundException('Academic year not found');
    const start = data.start_date
      ? new Date(data.start_date as string)
      : existing.start_date;
    const end = data.end_date
      ? new Date(data.end_date as string)
      : existing.end_date;
    assertTermDatesValid(start, end, year);
    await rejectOverlap(
      tx,
      tenantId,
      existing.academic_year_id,
      start,
      end,
      id,
    );
    if (data.is_current === true) {
      await tx.terms.updateMany({
        where: { tenant_id: tenantId, is_current: true, id: { not: id } },
        data: { is_current: false },
      });
    }
    return tx.terms.update({ where: { id, tenant_id: tenantId }, data });
  });
}
