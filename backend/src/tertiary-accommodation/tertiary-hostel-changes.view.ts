import { BadRequestException } from '@nestjs/common';
import type { hostel_changes } from '@prisma/client';
import type {
  HostelChangeViewDto,
  ProposeHostelChangeDto,
} from './dto/tertiary-hostel-change.dto';

const ROOM_FIELDS = ['floor', 'block', 'room_type'];
const FIELDS: Record<string, readonly string[]> = {
  amend: ['hostel_name', 'hostel_type', 'location', 'mess_attached'],
  room_add: ['room_number', 'capacity', ...ROOM_FIELDS],
  room_close: ['room_id'],
  room_reopen: ['room_id'],
};

/** What the approver is shown is all that is applied: nothing else is kept. */
export function assertFieldsOfKind(dto: ProposeHostelChangeDto): void {
  const allowed = ['kind', ...(FIELDS[dto.kind] ?? [])];
  const foreign = Object.entries(dto).find(
    ([key, value]) => value !== undefined && !allowed.includes(key),
  );
  if (foreign) {
    throw new BadRequestException(
      `${foreign[0]} does not belong to this kind of change.`,
    );
  }
}

/** The same predicate as apply: present means applied, empty clears. */
function said(
  label: string,
  value: string | number | boolean | null | undefined,
): string | false {
  if (value === null || value === undefined) return false;
  if (typeof value === 'boolean') return `${label}: ${value ? 'yes' : 'no'}`;
  return `${label}: ${value === '' ? 'cleared' : String(value)}`;
}

export function changeView(
  row: hostel_changes,
  hostelName: string,
): HostelChangeViewDto {
  const list = (parts: Array<string | false>) => parts.filter(Boolean);
  const words: Record<string, string> = {
    amend: list([
      said('name', row.hostel_name),
      said('kind', row.hostel_type),
      said('location', row.location),
      said('mess attached', row.mess_attached),
    ]).join(', '),
    retire: 'close the hostel',
    reopen: 'reopen the hostel',
    room_add: list([
      `add room ${row.room_number} (${row.capacity} places)`,
      said('floor', row.floor),
      said('block', row.block),
      said('type', row.room_type),
    ]).join(', '),
    room_close: `close room ${row.room_number}`,
    room_reopen: `reopen room ${row.room_number}`,
  };
  return {
    id: row.id,
    hostel_id: row.hostel_id,
    hostel_name: hostelName,
    kind: row.kind,
    summary: words[row.kind] ?? row.kind,
    version: row.base_version,
  };
}
