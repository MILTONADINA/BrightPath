/** Feature 06 FR-014 and FR-015: the hostel routes of backend/openapi.json. */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';

type Operation = keyof typeof API_OPERATIONS;

function path(operation: Operation, params: Record<string, string> = {}): string {
  return Object.entries(params).reduce(
    (result, [name, value]) => result.replace(`{${name}}`, encodeURIComponent(value)),
    API_OPERATIONS[operation].path.replace(/^\/api\/v1/, '')
  );
}

export interface Page<T> {
  data: T[];
  meta: { nextCursor: string | null; hasMore: boolean };
}

export interface Hostel {
  id: string;
  hostel_code: string;
  hostel_name: string;
  is_active: boolean;
  total_rooms: number;
  total_capacity: number;
  organization_id: string;
}

export interface HostelRoom {
  id: string;
  room_number: string;
  capacity: number;
  is_available: boolean;
}

export interface HostelAllocation {
  learner_name?: string;
  registration_number?: string;
  id: string;
  room_id: string;
  bed_number: string | null;
  semester_id: string | null;
  student_program_enrollment_id: string;
  status: string | null;
  check_in_date: string | null;
  check_out_date: string | null;
}

export interface AllocationOptions extends Page<{
  student_program_enrollment_id: string;
  registration_number: string;
  learner_name: string;
}> {
  semesters: { id: string; semester_name: string; start_date: string; end_date: string }[];
}

const paged = (after?: string) => ({ params: { limit: 100, ...(after ? { after } : {}) } });

export async function listHostels(after?: string): Promise<Page<Hostel>> {
  return (await backendApi.get<Page<Hostel>>(path('TertiaryHostelsController_list'), paged(after)))
    .data;
}

export async function createHostel(body: {
  organization_id: string;
  hostel_code: string;
  hostel_name: string;
}): Promise<void> {
  await backendApi.post(path('TertiaryHostelsController_create'), body);
}

export async function setHostelActive(hostelId: string, active: boolean): Promise<void> {
  const operation = active
    ? 'TertiaryHostelsController_reopen'
    : 'TertiaryHostelsController_retire';
  await backendApi.post(path(operation, { hostelId }), {});
}

export async function listRooms(hostelId: string, after?: string): Promise<Page<HostelRoom>> {
  const url = path('TertiaryHostelRoomsController_list', { hostelId });
  return (await backendApi.get<Page<HostelRoom>>(url, paged(after))).data;
}

export async function addRoom(
  hostelId: string,
  room_number: string,
  capacity: number
): Promise<void> {
  await backendApi.post(path('TertiaryHostelRoomsController_add', { hostelId }), {
    room_number,
    capacity,
  });
}

export async function setRoomAvailable(
  hostelId: string,
  roomId: string,
  available: boolean
): Promise<void> {
  const operation = available
    ? 'TertiaryHostelRoomsController_reopen'
    : 'TertiaryHostelRoomsController_close';
  await backendApi.post(path(operation, { hostelId, roomId }), {});
}

export async function listAllocations(
  hostelId: string,
  after?: string
): Promise<Page<HostelAllocation>> {
  const response = await backendApi.get<Page<HostelAllocation>>(
    path('TertiaryHostelAllocationsController_list'),
    { params: { hostel_id: hostelId, limit: 100, ...(after ? { after } : {}) } }
  );
  return response.data;
}

export async function allocationOptions(
  hostelId: string,
  after?: string
): Promise<AllocationOptions> {
  const url = path('TertiaryHostelsController_allocationOptions', { hostelId });
  return (await backendApi.get<AllocationOptions>(url, paged(after))).data;
}

export async function allocateBed(body: {
  room_id: string;
  bed_number: string;
  semester_id: string;
  student_program_enrollment_id: string;
}): Promise<void> {
  await backendApi.post(path('TertiaryHostelAllocationsController_allocate'), body);
}

export async function checkIn(id: string, check_in_date: string): Promise<void> {
  await backendApi.post(path('TertiaryHostelAllocationsController_checkIn', { id }), {
    check_in_date,
  });
}

export async function checkOut(id: string, check_out_date: string): Promise<void> {
  await backendApi.post(path('TertiaryHostelAllocationsController_checkOut', { id }), {
    check_out_date,
  });
}

export async function cancelAllocation(id: string): Promise<void> {
  await backendApi.post(path('TertiaryHostelAllocationsController_cancel', { id }), {});
}
