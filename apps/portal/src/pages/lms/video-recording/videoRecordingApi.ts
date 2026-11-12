/**
 * FR-004 recording controls client. Calls the NestJS API only (through the
 * shared backendApi); every transition sends an Idempotency-Key header and a
 * body intent_id, reused on retry of the same user action.
 */
import { backendApi } from "@/lib/api/backendApi";

export type RecordingViewState =
  | "off"
  | "recording"
  | "stopped"
  | "emergency_stopped"
  | "quarantined"
  | "released";

export type RecordingConsentState = "none" | "granted" | "withdrawn";

export interface RecordingStateView {
  lesson_id: string;
  recording_id: string | null;
  state: RecordingViewState;
  notice_active: boolean;
  quarantined: boolean;
  consent: {
    state: RecordingConsentState;
    authorization_id: string | null;
    granted_at: string | null;
    withdrawn_at: string | null;
  };
}

export type RecordingAction = "start" | "stop" | "emergency-stop" | "withdraw";

/** A refusal the screen can explain without leaking existence. */
export interface RecordingRefusal {
  kind: "not_authorized" | "not_found" | "conflict" | "error";
  missing: string[];
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

export async function postRecordingAction(
  lessonId: string,
  action: RecordingAction,
  intentId: string,
  reason?: string,
): Promise<RecordingStateView> {
  const body: Record<string, string> = { intent_id: intentId };
  if (action === "emergency-stop" || action === "withdraw") {
    body.reason = reason && reason.trim().length > 0 ? reason.trim() : "Stopped by host";
  }
  const { data } = await backendApi.post<RecordingStateView>(
    `/lms/lessons/${encodeURIComponent(lessonId)}/recording/${action}`,
    body,
    { headers: { "Idempotency-Key": intentId } },
  );
  return data;
}

export function toRecordingRefusal(error: unknown): RecordingRefusal {
  const response = (error as { response?: { status?: number; data?: { code?: string; details?: { missing?: unknown } } } })
    ?.response;
  const missing = Array.isArray(response?.data?.details?.missing)
    ? (response?.data?.details?.missing as unknown[]).filter((m): m is string => typeof m === "string")
    : [];
  if (response?.data?.code === "LMS.VIDEO.RECORDING_NOT_AUTHORIZED" || response?.status === 403) {
    return { kind: "not_authorized", missing };
  }
  if (response?.status === 404) return { kind: "not_found", missing: [] };
  if (response?.status === 409) return { kind: "conflict", missing: [] };
  return { kind: "error", missing: [] };
}

/** Plain-language labels for the FR-004 requirement vocabulary. */
export const REQUIREMENT_LABELS: Record<string, string> = {
  host_authority: "You are not the current host of this lesson",
  lawful_basis: "No current lawful-purpose or consent grant",
  participant_notice: "No participant notice on record",
  minor_protection: "No minor-protection approval",
  retention: "No retention approval",
  caption_or_transcript: "No captions or transcript provision",
  provider_controls: "Provider recording controls are not approved",
  emergency_stop: "No emergency-stop control on record",
};
