import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TimetableVersionDraftViewDto,
  TimetableVersionSlotDto,
} from './dto/timetable-version.dto';
import { timetableTimeToDate } from './timetable-time-coerce';

export type TimetableVersionReport = Record<string, unknown>[];

export const DRAFT_SELECT = {
  id: true,
  name: true,
  state: true,
  period_id: true,
  school_timezone: true,
  revision: true,
  base_version: true,
  slot_count: true,
  policy_version_id: true,
  validation_report: true,
} as const;

export type TimetableDraftRow = Prisma.timetable_versionsGetPayload<{
  select: typeof DRAFT_SELECT;
}>;

/** The stored report as a list; anything else (never validated) is an empty list. */
export function reportOf(value: unknown): TimetableVersionReport {
  return Array.isArray(value) ? (value as TimetableVersionReport) : [];
}

export function toDraftView(
  row: TimetableDraftRow,
  report?: TimetableVersionReport,
): TimetableVersionDraftViewDto {
  const errors = report ?? reportOf(row.validation_report);
  return {
    id: row.id,
    name: row.name,
    state: row.state,
    period_id: row.period_id,
    school_timezone: row.school_timezone,
    revision: row.revision,
    base_version: row.base_version,
    slot_count: row.slot_count,
    policy_version_id: row.policy_version_id,
    valid: row.state === 'validated' && errors.length === 0,
    errors,
  };
}

const uniq = (ids: readonly string[]): string[] => [...new Set(ids)];

/** One slot row; the section is always one of its own cohorts. */
export function slotCreateData(
  tenantId: string,
  organizationId: string,
  versionId: string,
  slotNo: number,
  slot: TimetableVersionSlotDto,
): Prisma.timetable_version_slotsCreateManyInput {
  return {
    tenant_id: tenantId,
    organization_id: organizationId,
    version_id: versionId,
    slot_no: slotNo,
    class_section_id: slot.class_section_id,
    subject_id: slot.subject_id,
    offering_version_id: slot.offering_version_id ?? null,
    local_day: slot.local_day,
    local_start: timetableTimeToDate(slot.local_start),
    local_end: timetableTimeToDate(slot.local_end),
    local_date_from: new Date(`${slot.local_date_from}T00:00:00Z`),
    local_date_to: new Date(`${slot.local_date_to}T00:00:00Z`),
    room_id: slot.room_id ?? null,
    staff_ids: uniq(slot.staff_ids),
    cohort_ids: uniq([slot.class_section_id, ...(slot.cohort_ids ?? [])]),
    resource_ids: uniq(slot.resource_ids ?? []),
  };
}

/** Full validation by the database function; nothing is written. */
export async function runTimetableValidation(
  prisma: Pick<PrismaService, '$queryRaw'>,
  tenantId: string,
  organizationId: string,
  versionId: string,
  schoolTimezone: string,
): Promise<TimetableVersionReport> {
  const rows = await prisma.$queryRaw<
    { report: unknown }[]
  >`SELECT public.timetable_version_validate(${tenantId}::uuid, ${organizationId}::uuid, ${versionId}::uuid, ${schoolTimezone}) AS report`;
  return reportOf(rows[0]?.report);
}
