import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  AcademicPeriodRefusal,
  AcademicPeriodVersion,
  AcademicPeriodVersionInput,
} from '../academic/tertiary-registration.helper';
import type { CreateAcademicPeriodVersionDto } from './dto/tertiary-academic-period.dto';

/**
 * FR-002 / BP-BLUEPRINT-0504-001: mapping between the DTO, the stored row and
 * the pure period helper. Dates are calendar days stored as @db.Date; they are
 * never inferred from a label.
 */

/** A stored version row as the service reads it (date columns are Date values). */
export interface PeriodVersionRow {
  period_key: string;
  version: number;
  model: string;
  timezone: string;
  start_date: Date;
  end_date: Date;
  registration_start: Date;
  registration_end: Date;
  add_drop_end: Date;
  mid_break_start: Date | null;
  mid_break_end: Date | null;
  exam_start: Date;
  exam_end: Date;
  result_publication_date: Date;
  effective_from: Date;
}

export function isoDay(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function dayOf(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** A required date the validation already accepted; a missing one is refused, never defaulted. */
export function requiredDayOf(iso: string | undefined): Date {
  if (!iso) throw periodRefusalError('date_missing');
  return dayOf(iso);
}

export function periodInputOf(
  dto: CreateAcademicPeriodVersionDto,
): AcademicPeriodVersionInput {
  return {
    periodId: dto.period_key,
    model: dto.model,
    timezone: dto.timezone,
    startDate: dto.start_date,
    endDate: dto.end_date,
    registrationStart: dto.registration_start,
    registrationEnd: dto.registration_end,
    addDropEnd: dto.add_drop_end,
    midBreakStart: dto.mid_break_start,
    midBreakEnd: dto.mid_break_end,
    examStart: dto.exam_start,
    examEnd: dto.exam_end,
    resultPublicationDate: dto.result_publication_date,
    effectiveFrom: dto.effective_from,
  };
}

export function toPeriodVersion(row: PeriodVersionRow): AcademicPeriodVersion {
  return {
    periodId: row.period_key,
    model: row.model as AcademicPeriodVersion['model'],
    timezone: row.timezone,
    startDate: isoDay(row.start_date),
    endDate: isoDay(row.end_date),
    registrationStart: isoDay(row.registration_start),
    registrationEnd: isoDay(row.registration_end),
    addDropEnd: isoDay(row.add_drop_end),
    midBreakStart: row.mid_break_start
      ? isoDay(row.mid_break_start)
      : undefined,
    midBreakEnd: row.mid_break_end ? isoDay(row.mid_break_end) : undefined,
    examStart: isoDay(row.exam_start),
    examEnd: isoDay(row.exam_end),
    resultPublicationDate: isoDay(row.result_publication_date),
    effectiveFrom: isoDay(row.effective_from),
    version: row.version,
  };
}

/** Maps a refused validation to a 422 with the stable code ACADEMIC_PERIOD_<REASON>. */
export function periodRefusalError(reason: AcademicPeriodRefusal): Error {
  return new UnprocessableEntityException({
    code: `ACADEMIC_PERIOD_${reason.toUpperCase()}`,
    message: 'The academic period version cannot be published as submitted',
  });
}

export function periodNotEffective(): Error {
  return new NotFoundException({
    code: 'ACADEMIC_PERIOD_NOT_EFFECTIVE',
    message: 'No academic period version takes effect on that date',
  });
}
