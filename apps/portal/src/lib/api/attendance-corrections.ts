/**
 * Correcting a mark of a submitted register (feature 31, rules 16 to 20).
 * Every effect carries the caller's intent_id, also as the Idempotency-Key.
 */
import { backendApi } from './backendApi';

export const MARK_STATUSES = ['present', 'absent', 'late', 'excused', 'half_day'] as const;
export type MarkStatus = (typeof MARK_STATUSES)[number];
export const markLabel = (status: string) => status.replace('_', ' ');

export interface Page<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}
export interface CorrectableClass { id: string; name: string }
export interface CorrectableRegister { id: string; date: string; status: string }
export interface SheetMark {
  student_id: string;
  learner_name: string;
  status: MarkStatus;
  version_no: number;
  original_status: string;
  pending: boolean;
  history: { version_no: number; status: string; reason: string; corrected_at: string }[];
}
export interface CorrectionSheet {
  record_id: string;
  date: string;
  register_status: string;
  window_closes_at: string | null;
  window_open: boolean;
  second_person_required: boolean;
  marks: Page<SheetMark>;
}
export interface PendingCorrection {
  request_id: string;
  learner_name: string;
  date: string;
  own_request: boolean;
  base_version_no: number;
  base_status: string;
  status: string;
  reason: string;
}
export interface CorrectionBody {
  intent_id: string;
  student_id: string;
  base_version_no: number;
  base_status: MarkStatus;
  status: MarkStatus;
  reason: string;
}
export interface DecisionBody {
  intent_id: string;
  decision: 'approve' | 'reject';
  base_version_no: number;
  reason: string;
}

const PAGE = 50;
const id = encodeURIComponent;
const idempotent = (intent: string) => ({ headers: { 'Idempotency-Key': intent } });

async function page<T>(url: string, cursor: string | undefined): Promise<T> {
  const { data } = await backendApi.get<T>(url, { params: { limit: PAGE, cursor } });
  return data;
}

export const listCorrectableClasses = (cursor?: string) =>
  page<Page<CorrectableClass>>('/attendance/correctable-classes', cursor);
export const listCorrectableRegisters = (classId: string, cursor?: string) =>
  page<Page<CorrectableRegister>>(`/attendance/correctable-classes/${id(classId)}/registers`, cursor);
export const readCorrectionSheet = (recordId: string, cursor?: string) =>
  page<CorrectionSheet>(`/attendance/records/${id(recordId)}/correction-sheet`, cursor);
export const listPendingCorrections = (cursor?: string) =>
  page<Page<PendingCorrection>>('/attendance/correction-requests', cursor);

export async function sendCorrection(recordId: string, body: CorrectionBody, secondPerson: boolean) {
  const path = secondPerson ? 'correction-requests' : 'corrections';
  await backendApi.post(`/attendance/records/${id(recordId)}/${path}`, body, idempotent(body.intent_id));
}

export async function decideCorrection(requestId: string, body: DecisionBody) {
  await backendApi.post(
    `/attendance/correction-requests/${id(requestId)}/decision`, body, idempotent(body.intent_id),
  );
}
