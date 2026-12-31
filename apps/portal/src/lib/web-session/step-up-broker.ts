/**
 * Feature 42 FR-009 / FR-010 / US-42.4: portal step-up broker (BFF mode only).
 *
 * `withStepUp(purpose, run)` runs one backend call. When the backend answers
 * with the registered code `AUTH.ELEVATION.REQUIRED` (backend
 * ceremony-errors.helper.ts elevationRequired()), the mounted StepUpProvider
 * (components/web-session/StepUpProvider.tsx) opens the step-up dialog for that
 * purpose, and the call is retried ONCE, only after the server granted
 * elevation for that same purpose (POST /auth/web-session/elevate answered
 * 200 with the same purpose). Cancel, denial or any other failure rethrows the
 * original error. There is no SMS, email, biometric or notification path.
 *
 * Responses are told apart by their code, never by HTTP status: a 403 for any
 * other reason (role, tenant, MFA policy) is never turned into a step-up.
 * The retry is safe: the backend refuses an unelevated request in a guard,
 * before the idempotency interceptor or handler runs, so nothing was applied.
 *
 * In legacy or unavailable mode this is a plain pass-through.
 */
import type { BffElevationBinding, BffElevationPurpose } from "./bff-elevation";
import { isBffSessionMode } from "./session-mode";

export const ELEVATION_REQUIRED_CODE = "AUTH.ELEVATION.REQUIRED";

function codeOf(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as { code?: unknown; error?: unknown };
  if (typeof record.code === "string") return record.code;
  const nested = record.error;
  if (typeof nested === "object" && nested !== null) return (nested as { code?: unknown }).code;
  return undefined;
}

/** True only for the registered elevation-required code (axios or fetch shapes). */
export function isElevationRequired(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const response = (error as { response?: { data?: unknown } }).response;
  const candidates = [response?.data, (error as { body?: unknown }).body, error];
  return candidates.some((c) => codeOf(c) === ELEVATION_REQUIRED_CODE);
}

/** Resolves true only after the server granted elevation for `purpose` (and `binding`, when one is given). */
export type StepUpHandler = (purpose: BffElevationPurpose, binding?: BffElevationBinding) => Promise<boolean>;

let activeHandler: StepUpHandler | null = null;

/** Registered by the mounted StepUpProvider; returns the unregister function. */
export function registerStepUpHandler(handler: StepUpHandler): () => void {
  activeHandler = handler;
  return () => {
    if (activeHandler === handler) activeHandler = null;
  };
}

export async function withStepUp<T>(
  purpose: BffElevationPurpose,
  run: () => Promise<T>,
  /** The one operation the step-up authorizes, for a purpose that binds one. */
  binding?: BffElevationBinding,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isBffSessionMode() || !isElevationRequired(error) || activeHandler === null) throw error;
    const granted = await activeHandler(purpose, binding);
    if (!granted) throw error;
    return run();
  }
}

/**
 * INV-AUTHZ-610: an act that takes a second factor answers this code to a holder
 * whose session has not proved one. Nothing was written and the idempotency key
 * is released, so the same request, with the same key, may be sent once more.
 */
export const SECOND_FACTOR_REQUIRED_CODE = "SECURITY.STEP_UP.REQUIRED";

export function isSecondFactorRequired(error: unknown): boolean {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  return codeOf(data) === SECOND_FACTOR_REQUIRED_CODE;
}

/** One dialog for every request refused while it is open. */
let confirming: Promise<boolean> | null = null;

export async function resendAfterSecondFactor<T>(error: unknown, resend: () => Promise<T>): Promise<T> {
  if (!isBffSessionMode() || activeHandler === null) throw error;
  confirming ??= activeHandler("SCHOOL_DUTY").finally(() => {
    confirming = null;
  });
  if (!(await confirming)) throw error;
  return resend();
}
