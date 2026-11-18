/**
 * Appeal stage availability (FR-012, FR-013, LB-07-ACADEMIC, LB-07-VALUES).
 *
 * Grade appeal is list B of FIRST_SCHOOL_PORTAL_V1: it exists only when the
 * school's SIGNED assessment policy has an appeal stage. The product-safety
 * default is "no appeal stage" — the Appeals tab is absent, not disabled.
 *
 * The backend exposes no policy read for the portal yet (open question
 * recorded in the stage notes), so the signal below is `null` and the stage
 * stays absent. When a server read of the signed policy exists, pass its
 * result here; nothing on the client may switch the stage on by itself.
 */
export interface AppealStageSignal {
  /** True only when the server reports a signed policy with an appeal stage. */
  appeal_enabled: boolean;
}

/** Deny by default: only an explicit server `true` enables the stage. */
export function isAppealStageEnabled(signal: AppealStageSignal | null | undefined): boolean {
  return signal?.appeal_enabled === true;
}

/**
 * The current server signal. No backend endpoint reports the signed policy's
 * appeal stage yet, so this is `null` (stage absent).
 */
export const CURRENT_APPEAL_STAGE_SIGNAL: AppealStageSignal | null = null;
