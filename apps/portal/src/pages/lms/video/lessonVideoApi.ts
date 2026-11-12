/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 / US-72.2 portal client for live lessons.
 * Calls the NestJS API only (through backendApi); never a provider SDK and
 * never Supabase. The wire types mirror backend/src/lms/video/dto and are
 * replaced by the generated @brightpath/shared projection once regenerated.
 */
import { backendApi } from "@/lib/api/backendApi";

export type MeetingState = "creating" | "ready" | "unavailable";

export interface LiveLesson {
  id: string;
  class_id: string;
  subject_id: string;
  lesson_version: number;
  status: string;
  starts_at: string;
  ends_at: string;
  school_timezone: string;
  local_date: string;
  local_start_time: string;
  local_end_time: string;
  meeting_state: MeetingState;
  audience_size: number | null;
  created_at: string;
}

export interface ScheduleLessonInput {
  class_id: string;
  subject_id: string;
  local_date: string;
  local_start_time: string;
  local_end_time: string;
}

export interface JoinHandoff {
  lesson_id: string;
  handoff_token: string;
  expires_at: string;
  single_use: true;
}

/** One intent per user action: a retry reuses it so the server replays, never duplicates. */
export interface LessonIntent {
  intentId: string;
  idempotencyKey: string;
}

export function newLessonIntent(): LessonIntent {
  const id = crypto.randomUUID();
  return { intentId: id, idempotencyKey: `lms-lesson-${id}` };
}

export async function scheduleLesson(input: ScheduleLessonInput, intent: LessonIntent): Promise<LiveLesson> {
  const { data } = await backendApi.post<LiveLesson>(
    "/lms/lessons",
    { ...input, intent_id: intent.intentId },
    { headers: { "Idempotency-Key": intent.idempotencyKey } },
  );
  return data;
}

export async function requestJoin(lessonId: string, intent: LessonIntent): Promise<JoinHandoff> {
  const { data } = await backendApi.post<JoinHandoff>(
    `/lms/lessons/${encodeURIComponent(lessonId)}/join`,
    { intent_id: intent.intentId },
    { headers: { "Idempotency-Key": intent.idempotencyKey } },
  );
  return data;
}

export type LessonErrorKind = "not_available" | "denied" | "already_scheduled" | "retry" | "invalid";

/** Clients discriminate by `code`, never by HTTP status (cross-spec convention). */
export function lessonErrorKind(error: unknown): LessonErrorKind {
  const code = (error as { response?: { data?: { code?: string } } })?.response?.data?.code ?? "";
  // Feature 53 may register these in DOMAIN.CATEGORY.SPECIFIC form; match either spelling.
  if (/LESSON[._]ALREADY[._]SCHEDULED$/.test(code)) return "already_scheduled";
  if (/JOIN[._]DENIED$/.test(code) || code === "AUTH.ROLE.INSUFFICIENT" || code === "RESOURCE.NOT_FOUND") return "denied";
  if (code.startsWith("RELEASE")) return "not_available";
  if (code.startsWith("VALIDATION")) return "invalid";
  return "retry";
}
