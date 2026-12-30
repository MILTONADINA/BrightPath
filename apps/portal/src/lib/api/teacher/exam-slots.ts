import { backendApi } from '../backendApi';

// ============================================================================
// EXAM TIMETABLE CRUD
// ============================================================================

export interface ExamSlot {
  id: string;
  course_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  venue: string | null;
  invigilator_id: string | null;
  term_id: string;
  tenant_id: string;
  created_at: string;
  courses?: { code: string; name: string };
  terms?: { name: string };
  profiles?: { full_name: string };
}

// @db.Time cols serialize as ISO ("1970-01-01T09:00:00.000Z"); slice to HH:mm for <input type="time"> + ExamSlotsTable ":"-split display.
const toHhMm = (v?: string | null): string =>
  v ? (v.includes('T') ? v.slice(11, 16) : v.slice(0, 5)) : '';
export async function fetchExamSlots(termId: string): Promise<ExamSlot[]> {
  // A database/API failure is not an empty exam timetable; keep the rejection
  // observable to the routed page (INV-TRUTH-001).
  const { data } = await backendApi.get<ExamSlot[] | { data: ExamSlot[] }>(
    '/exams/timetable/slots',
    {
      params: { term_id: termId },
    }
  );
  const slots = Array.isArray(data) ? data : (data?.data ?? []);
  return slots.map((s) => ({
    ...s,
    start_time: toHhMm(s.start_time),
    end_time: toHhMm(s.end_time),
  }));
}

export async function saveExamSlot(
  slot: {
    course_id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue?: string;
    invigilator_id?: string;
    term_id: string;
  },
  existingId?: string
): Promise<void> {
  // @IsOptional only skips undefined/null; an empty string still hits @IsUUID and
  // 400s. The form sends "" when invigilator/venue are blank — normalize to undefined.
  const payload = {
    ...slot,
    venue: slot.venue || undefined,
    invigilator_id: slot.invigilator_id || undefined,
  };
  const url = existingId ? `/exams/timetable/slots/${existingId}` : '/exams/timetable/slots';
  await (existingId ? backendApi.patch(url, payload) : backendApi.post(url, payload));
}

export async function deleteExamSlotById(slotId: string): Promise<void> {
  await backendApi.delete(`/exams/timetable/slots/${slotId}`);
}
