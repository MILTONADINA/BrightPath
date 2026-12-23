/**
 * Boarding - read-side boundary mappers
 *
 * The backend (Prisma schema) is the source of truth and returns raw rows
 * whose column names differ from what the portal pages read. These mappers
 * translate the verified backend column names into the field names the
 * components expect, so the UI behaviour stays identical without the pages
 * reading undefined fields (which previously caused blank cells and a
 * `new Date(undefined)` crash on the exeat date renders).
 */

import type { Dormitory, DormitoryRoom, ExeatRequest } from './types';

/**
 * Backend `dormitories` row → portal `Dormitory`.
 * Verified columns: gender_restriction, building_number, floor_count,
 * is_active (there is NO dormitory_type, status or location column).
 *  - status          ← is_active ? 'active' : 'inactive'
 *  - dormitory_type  ← gender_restriction (gender label shown in the Type column)
 *  - location        ← building_number
 */
export function mapDormitory(row: Record<string, unknown>): Dormitory {
  const isActive = row.is_active;
  const status =
    typeof row.status === 'string' && row.status
      ? (row.status as string)
      : isActive === false
        ? 'inactive'
        : 'active';
  return {
    ...(row as object),
    id: String(row.id ?? ''),
    name: (row.name as string) ?? '',
    capacity: (row.capacity as number) ?? 0,
    dormitory_type:
      (row.dormitory_type as string) ?? (row.gender_restriction as string) ?? '',
    gender_restriction: row.gender_restriction as string | undefined,
    building_number: row.building_number as string | undefined,
    floor_count: row.floor_count as number | undefined,
    is_active: typeof isActive === 'boolean' ? isActive : status === 'active',
    status,
    location: (row.location as string) ?? (row.building_number as string) ?? undefined,
  } as Dormitory;
}

/**
 * Backend `dormitory_rooms` row → portal `DormitoryRoom`.
 * Verified column is `floor_number` (the page reads `floor`).
 */
export function mapDormitoryRoom(row: Record<string, unknown>): DormitoryRoom {
  return {
    ...(row as object),
    floor: (row.floor as number) ?? (row.floor_number as number) ?? undefined,
    floor_number: row.floor_number as number | undefined,
  } as DormitoryRoom;
}

/**
 * Backend `exeat_requests` row → portal `ExeatRequest`.
 * Verified columns are `leave_start` / `leave_end` (the page reads
 * `departure_date` / `expected_return_date`). Those are the PLANNED leave
 * window; the observed transitions are `sign_out_time` / `sign_in_time`, null
 * until a departure / return is recorded (BP-BOARDING-CUSTODY-001).
 */
export function mapExeatRequest(row: Record<string, unknown>): ExeatRequest {
  return {
    ...(row as object),
    departure_date:
      (row.departure_date as string) ?? (row.leave_start as string) ?? '',
    expected_return_date:
      (row.expected_return_date as string) ?? (row.leave_end as string) ?? '',
    sign_out_time: (row.sign_out_time as string | null | undefined) ?? null,
    sign_in_time: (row.sign_in_time as string | null | undefined) ?? null,
    is_late_return: row.is_late_return === true,
  } as ExeatRequest;
}
