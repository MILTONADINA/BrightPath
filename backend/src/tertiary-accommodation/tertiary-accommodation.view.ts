/**
 * Response projections. Money columns and `special_requirements` are never
 * projected (feature 06 FR-016, FR-018).
 */
import type {
  hostel_allocations,
  hostel_rooms,
  university_hostels,
} from '@prisma/client';
import type {
  HostelAllocationViewDto,
  HostelRoomViewDto,
  HostelViewDto,
} from './dto/tertiary-accommodation-response.dto';
import { awaitingApproval } from './tertiary-stay.helper';

/** A `@db.Date` value as YYYY-MM-DD. */
export const calendarDay = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

export function hostelView(row: university_hostels): HostelViewDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    hostel_code: row.hostel_code,
    hostel_name: row.hostel_name,
    hostel_type: row.hostel_type ?? null,
    location: row.location ?? null,
    mess_attached: row.mess_attached ?? false,
    is_active: row.is_active,
    awaiting_approval: awaitingApproval(row) || undefined,
    version: awaitingApproval(row) ? (row.version ?? 0) : undefined,
    total_rooms: row.total_rooms,
    total_capacity: row.total_capacity,
  };
}

export function roomView(row: hostel_rooms): HostelRoomViewDto {
  return {
    id: row.id,
    hostel_id: row.hostel_id,
    room_number: row.room_number,
    capacity: row.capacity,
    floor: row.floor ?? null,
    block: row.block ?? null,
    room_type: row.room_type ?? null,
    is_available: row.is_available !== false,
  };
}

export function allocationView(
  row: hostel_allocations,
  hostelId: string,
): HostelAllocationViewDto {
  return {
    id: row.id,
    hostel_id: hostelId,
    room_id: row.hostel_room_id,
    bed_number: row.bed_number ?? null,
    semester_id: row.semester_id ?? null,
    student_program_enrollment_id: row.student_program_enrollment_id,
    status: row.status ?? null,
    check_in_date: calendarDay(row.check_in_date),
    check_out_date: calendarDay(row.check_out_date),
    stay_starts_on: calendarDay(row.stay_starts_on) ?? undefined,
    stay_ends_on: calendarDay(row.stay_ends_on) ?? undefined,
    awaiting_approval: awaitingApproval(row) || undefined,
    version: awaitingApproval(row) ? (row.version ?? 0) : undefined,
  };
}

/** The names a list shows beside the identifiers. */
export function allocationNames(row: {
  hostel_rooms?: {
    room_number?: string;
    university_hostels?: { hostel_name?: string } | null;
  } | null;
  student_program_enrollments?: {
    students?: { first_name?: string; last_name?: string } | null;
  } | null;
}) {
  const learner = row.student_program_enrollments?.students;
  return {
    learner_name: learner
      ? `${learner.first_name ?? ''} ${learner.last_name ?? ''}`.trim()
      : undefined,
    hostel_name: row.hostel_rooms?.university_hostels?.hostel_name,
    room_number: row.hostel_rooms?.room_number,
  };
}
