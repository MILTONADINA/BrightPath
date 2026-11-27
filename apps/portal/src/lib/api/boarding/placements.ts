/**
 * Placement API (US-06.2, FR-002).
 *
 * POST /boarding/placements takes exactly the PlaceLearnerDto keys (the global
 * ValidationPipe forbids any other key): learner_id, room_id, bed_number,
 * start_date, reason, review_note?, intent_id. Refusals arrive as codes:
 * BED_TAKEN, CAPACITY_EXCEEDED, NOT_ELIGIBLE, BED_INVALID,
 * PLACEMENT_POLICY_NOT_CONFIGURED, SAFEGUARDING_REVIEW_REQUIRED,
 * INTENT_CONFLICT, BOARDING_CAPABILITY_REQUIRED.
 *
 * GET /boarding/placements is the cursor-paged history (limit <= 100,
 * optional dormitory_id filter). Rows carry ids and a closed status
 * (RESERVED, ACTIVE, ENDED, UNKNOWN); every field is read defensively and a
 * missing value renders as not recorded, never as a guess.
 */
import { backendApi } from '../backendApi';
import { fetchStudents } from '../students/list';
import {
  CUSTODY_PAGE_LIMIT,
  intentHeaders,
  readCustodyPage,
  type CustodyIntent,
  type CustodyPage,
} from '@/components/boarding/custody/custody-request';

export interface PlaceLearnerInput {
  learner_id: string;
  room_id: string;
  bed_number: string;
  start_date: string;
  reason: string;
  review_note?: string;
}

export interface PlacementResult {
  id: string;
}

export async function placeLearner(
  input: PlaceLearnerInput,
  intent: CustodyIntent,
): Promise<PlacementResult> {
  const body: Record<string, string> = {
    learner_id: input.learner_id,
    room_id: input.room_id,
    bed_number: input.bed_number.trim(),
    start_date: input.start_date,
    reason: input.reason.trim(),
    intent_id: intent.intentId,
  };
  const note = input.review_note?.trim();
  if (note) body.review_note = note;
  const { data } = await backendApi.post<PlacementResult>(
    '/boarding/placements',
    body,
    intentHeaders(intent),
  );
  return data;
}

export interface PlacementHistoryRow {
  id: string;
  learner_id: string | null;
  learner_name: string | null;
  room_label: string | null;
  bed_number: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string | null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

/** Allow-list projection of one history row; no other field is kept. */
export function toPlacementHistoryRow(raw: Record<string, unknown>): PlacementHistoryRow {
  const student = (raw.students ?? raw.learner) as Record<string, unknown> | undefined;
  const first = text(student?.first_name);
  const last = text(student?.last_name);
  const room = (raw.dormitory_rooms ?? raw.room) as Record<string, unknown> | undefined;
  return {
    id: String(raw.id ?? ''),
    learner_id: text(raw.learner_id) ?? text(raw.student_id),
    learner_name: first || last ? [first, last].filter(Boolean).join(' ') : null,
    room_label: text(room?.room_number) ?? text(raw.room_number),
    bed_number: text(raw.bed_number),
    start_date: text(raw.start_date),
    end_date: text(raw.end_date),
    status: text(raw.status),
  };
}

export async function fetchPlacementHistoryPage(
  after?: string,
  dormitoryId?: string,
): Promise<CustodyPage<PlacementHistoryRow>> {
  const response = await backendApi.get('/boarding/placements', {
    params: {
      limit: CUSTODY_PAGE_LIMIT,
      ...(dormitoryId ? { dormitory_id: dormitoryId } : {}),
      ...(after ? { after } : {}),
    },
  });
  const page = readCustodyPage<Record<string, unknown>>(response);
  return { ...page, rows: page.rows.map(toPlacementHistoryRow) };
}

export interface PlacementRoom {
  id: string;
  room_number: string;
  capacity: number | null;
  occupied: number | null;
}

/** Rooms of one dormitory with capacity and the live placement count. */
export async function fetchPlacementRoomsPage(
  dormitoryId: string,
  after?: string,
): Promise<CustodyPage<PlacementRoom>> {
  const response = await backendApi.get('/boarding/rooms', {
    params: { dormitoryId, limit: CUSTODY_PAGE_LIMIT, ...(after ? { after } : {}) },
  });
  const page = readCustodyPage<Record<string, unknown>>(response);
  return {
    ...page,
    rows: page.rows.map((row) => {
      const count = (row._count as { bed_allocations?: unknown } | undefined)?.bed_allocations;
      return {
        id: String(row.id ?? ''),
        room_number: text(row.room_number) ?? '—',
        capacity: typeof row.capacity === 'number' ? row.capacity : null,
        occupied: typeof count === 'number' ? count : null,
      };
    }),
  };
}

/** Free beds are only a guide: unknown capacity or count is not "free". */
export function roomHasFreeBed(room: PlacementRoom): boolean {
  return room.capacity !== null && room.occupied !== null && room.occupied < room.capacity;
}

export interface PlacementLearnerOption {
  id: string;
  label: string;
}

/** Bounded learner search for the placement form (identity fields only). */
export async function searchPlacementLearners(search: string): Promise<PlacementLearnerOption[]> {
  const { students } = await fetchStudents({ search, limit: 25 });
  return students.map((student) => ({
    id: student.id,
    label: [student.first_name, student.last_name].filter(Boolean).join(' ') +
      (student.admission_number ? ` (${student.admission_number})` : ''),
  }));
}
