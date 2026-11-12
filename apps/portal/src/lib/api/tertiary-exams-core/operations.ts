/**
 * Typed feature 87 operations used by the staff exam screens. Paths and bodies
 * follow the backend controllers exactly:
 *   GET  /university/exams/modes                         (US-87.1, FR-001)
 *   POST /university/exams/modes                         (SetExamModeDto)
 *   GET  /university/exams/periods                       (bounded, take 200)
 *   POST /university/exams/periods/:id/publish|cancel    (no body DTO)
 *   POST /university/exams/periods/:id/supersede         (SupersedeExamPeriodDto)
 *   GET  /university/exams/registrations                 (bounded, take 100)
 *   POST /university/exams/registrations/:id/decisions   (RecordRegistrationDecisionDto)
 *   POST /university/exams/registrations/:id/attempts    (RecordExamAttemptDto)
 *   POST /university/exams/registrations/:id/slips       (IssueExamSlipDto)
 *   POST /university/exams/registrations/:id/arrangements(RequestExamArrangementDto)
 *   GET  /university/exams/clock                         (ExamClockProvenanceDto)
 * Every mutation takes the caller's intent id so a retry of the same action
 * replays instead of duplicating.
 */
import { getJson, postWithIntent, unwrapEnvelope, unwrapList } from "./http";
import type {
  ExamArrangementRequest,
  ExamAttempt,
  ExamAttemptInput,
  ExamClockProvenance,
  ExamModeActivation,
  ExamSlip,
  RegistrationDecision,
  RegistrationDecisionInput,
  SetExamModeInput,
  SupersedeExamPeriodInput,
  TertiaryExamPeriod,
  TertiaryExamRegistration,
} from "./types";

const BASE = "/university/exams";

// ---------------------------------------------------------------- modes (US-87.1)

export async function listExamModeActivations(): Promise<ExamModeActivation[]> {
  return unwrapList<ExamModeActivation>(await getJson<unknown>(`${BASE}/modes`));
}

export function setExamMode(input: SetExamModeInput, intentId: string): Promise<ExamModeActivation> {
  return postWithIntent<ExamModeActivation>(`${BASE}/modes`, intentId, { ...input }, { bodyIntent: true });
}

// -------------------------------------------------------------- periods (US-87.2)

export async function listTertiaryExamPeriods(): Promise<TertiaryExamPeriod[]> {
  return unwrapList<TertiaryExamPeriod>(await getJson<unknown>(`${BASE}/periods`));
}

export function publishExamPeriod(id: string, intentId: string): Promise<TertiaryExamPeriod> {
  return postWithIntent(`${BASE}/periods/${encodeURIComponent(id)}/publish`, intentId, undefined, {
    bodyIntent: false,
  });
}

export function cancelExamPeriod(id: string, intentId: string): Promise<TertiaryExamPeriod> {
  return postWithIntent(`${BASE}/periods/${encodeURIComponent(id)}/cancel`, intentId, undefined, {
    bodyIntent: false,
  });
}

/** Supersede and correct share one route: both create a new draft version. */
export function supersedeExamPeriod(
  id: string,
  input: SupersedeExamPeriodInput,
  intentId: string,
): Promise<TertiaryExamPeriod> {
  return postWithIntent(`${BASE}/periods/${encodeURIComponent(id)}/supersede`, intentId, { ...input }, {
    bodyIntent: false,
  });
}

export async function getExamClock(): Promise<ExamClockProvenance> {
  return unwrapEnvelope<ExamClockProvenance>(await getJson<unknown>(`${BASE}/clock`));
}

// -------------------------------------------------------- registrations (US-87.3)

export async function listTertiaryExamRegistrations(
  examPeriodId?: string,
): Promise<TertiaryExamRegistration[]> {
  const raw = await getJson<unknown>(`${BASE}/registrations`, {
    examPeriodId: examPeriodId || undefined,
  });
  return unwrapList<TertiaryExamRegistration>(raw);
}

export function recordRegistrationDecision(
  registrationId: string,
  input: RegistrationDecisionInput,
  intentId: string,
): Promise<RegistrationDecision> {
  return postWithIntent(
    `${BASE}/registrations/${encodeURIComponent(registrationId)}/decisions`,
    intentId,
    { ...input },
    { bodyIntent: true },
  );
}

export function recordExamAttempt(
  registrationId: string,
  input: ExamAttemptInput,
  intentId: string,
): Promise<ExamAttempt> {
  return postWithIntent(
    `${BASE}/registrations/${encodeURIComponent(registrationId)}/attempts`,
    intentId,
    { ...input },
    { bodyIntent: true },
  );
}

// ---------------------------------------------------------------- slips (US-87.7)

export function issueExamSlip(registrationId: string, intentId: string): Promise<ExamSlip> {
  return postWithIntent(
    `${BASE}/registrations/${encodeURIComponent(registrationId)}/slips`,
    intentId,
    {},
    { bodyIntent: true },
  );
}

export function requestExamArrangement(
  registrationId: string,
  reason: string,
  intentId: string,
): Promise<ExamArrangementRequest> {
  return postWithIntent(
    `${BASE}/registrations/${encodeURIComponent(registrationId)}/arrangements`,
    intentId,
    { reason },
    { bodyIntent: true },
  );
}
