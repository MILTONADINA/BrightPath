/**
 * Feature 08 cohort-profile reads (US-08.1, US-08.4, US-08.5). The shared API
 * package does not yet project these operations, so they are called through
 * backendApi with locally typed response shapes mirroring the backend DTOs in
 * backend/src/cohort-profiles/. Read-only: no mutation is exposed here because
 * no feature-08 operation is enabled while ADR-007 is Proposed.
 */
import { backendApi } from "@/lib/api/backend-api-client";

export type ProfileCellStatus = "EVIDENCED" | "UNAVAILABLE";

export interface ProfileClaimCell {
  dimension: string;
  subject: string;
  label: string;
  status: ProfileCellStatus;
}

export interface ProfileClaimsView {
  profile: { profile_key: string; version: number } | null;
  cells: ProfileClaimCell[];
}

export type SignalState = "OBSERVED" | "MISSING" | "UNKNOWN";

export interface JourneySignal {
  signal_name: string;
  unit: string;
  alert_owner: string;
  runbook_ref: string;
  state: SignalState;
  alerting: boolean;
  last_seen: string | null;
  state_age_seconds: number | null;
  outcomes: { outcome: string; count: number }[];
}

export interface JourneySignalsView {
  journey: string;
  window_seconds: number;
  signals: JourneySignal[];
  drops: { reason: string; count: number }[];
}

export interface ManifestTransition {
  from_state: string | null;
  to_state: string;
  receipt_digest: string;
  created_at: string;
}

export interface ReleaseManifestItem {
  id: string;
  environment: string;
  sequence: number;
  manifest_digest: string;
  predecessor_digest: string | null;
  cohort_key: string;
  profile_key: string;
  profile_version: number;
  state: string;
  created_at: string;
  state_changed_at: string;
  transitions?: ManifestTransition[];
}

export interface VerificationFailure {
  action: string;
  outcome_code: string;
  created_at: string;
}

export interface ManifestPage {
  items: ReleaseManifestItem[];
  next_cursor: string | null;
  verification_failures?: VerificationFailure[];
}

export interface CohortMemberItem {
  id: string;
  cohort_key: string;
  tenant_id: string;
  status: string;
  created_at: string;
}

export interface CohortPage {
  items: CohortMemberItem[];
  next_cursor: string | null;
}

/** Page size for control-plane reads; the backend caps it at 100. */
export const CONTROL_PAGE_LIMIT = 25;
export const CONTROL_PAGE_MAX = 100;

/** Journey ids follow the backend slug pattern. */
export const JOURNEY_PATTERN = /^[a-z][a-z0-9_.-]{0,63}$/;

export async function fetchProfileClaims(): Promise<ProfileClaimsView> {
  const { data } = await backendApi.get<ProfileClaimsView>("/profile/claims");
  return data;
}

export async function fetchJourneySignals(journey: string): Promise<JourneySignalsView> {
  const { data } = await backendApi.get<JourneySignalsView>(
    `/ops/signals/${encodeURIComponent(journey)}`,
  );
  return data;
}

function pageParams(cursor: string | null) {
  return {
    limit: Math.min(CONTROL_PAGE_LIMIT, CONTROL_PAGE_MAX),
    ...(cursor ? { cursor } : {}),
  };
}

export async function fetchManifestPage(cursor: string | null): Promise<ManifestPage> {
  const { data } = await backendApi.get<ManifestPage>("/control/manifests", {
    params: pageParams(cursor),
  });
  return data;
}

export async function fetchCohortPage(cursor: string | null): Promise<CohortPage> {
  const { data } = await backendApi.get<CohortPage>("/control/cohorts", {
    params: pageParams(cursor),
  });
  return data;
}

export type CohortErrorKind = "denied" | "not_found" | "unavailable" | "error";

interface ErrorShape {
  response?: { status?: number; data?: { code?: unknown; error?: { code?: unknown } } };
}

/** Error code of a backend refusal, from either envelope form. */
export function cohortErrorCode(error: unknown): string | null {
  const data = (error as ErrorShape | null)?.response?.data;
  const code = data?.error?.code ?? data?.code;
  return typeof code === "string" ? code : null;
}

/**
 * Clients discriminate by code first, then status. Unknown and unauthorized
 * callers receive the same refusal, so "denied" never reveals existence.
 */
export function classifyCohortError(error: unknown): CohortErrorKind {
  const code = cohortErrorCode(error);
  const status = (error as ErrorShape | null)?.response?.status;
  if (code === "PROFILE.CAPABILITY.NOT_GRANTED" || status === 401 || status === 403) {
    return "denied";
  }
  if (code === "OPS.SIGNAL.JOURNEY_NOT_FOUND" || status === 404) return "not_found";
  if (status === 503) return "unavailable";
  return "error";
}
