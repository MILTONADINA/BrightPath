import { backendApi } from "@/lib/api/backendApi";

/**
 * Release activation client (BP-RELEASE-ACTIVATION-001). Backend only: the
 * portal never decides which transitions are allowed; it renders the
 * `allowed_next_states` the backend returns and submits one transition with a
 * stable intent id that doubles as the Idempotency-Key.
 */
export type ReleaseActivationState =
  | "DISABLED"
  | "STAGED"
  | "ENABLED"
  | "SUSPENDED"
  | "REVOKED"
  | "EXPIRED"
  | "SUPERSEDED";

export interface ReleaseActivationSummary {
  manifest_digest: string;
  state: ReleaseActivationState;
  manifest_sequence: string;
  receipt_id: string;
  allowed_next_states: ReleaseActivationState[];
  updated_at: string;
}

export interface ReleaseProfileView {
  profile_id: string;
  state: ReleaseActivationState | null;
  manifest_digest: string | null;
  receipt_id: string | null;
  operations: string[];
  allowed_next_states: ReleaseActivationState[];
  activations: ReleaseActivationSummary[];
}

export interface ReleaseTransitionRequest {
  to_state: ReleaseActivationState;
  manifest_digest: string;
  receipt_ref: string;
  intent_id: string;
}

export interface ReleaseTransitionResult {
  profile_id: string;
  manifest_digest: string;
  state: ReleaseActivationState;
  replayed: boolean;
  receipt: {
    receipt_id: string;
    from_state: ReleaseActivationState;
    to_state: ReleaseActivationState;
    outcome: "COMMITTED" | "REJECTED";
    failure_code: string | null;
    signers: string[];
    receipt_ref: string;
    committed_at: string;
  };
}

export const RELEASE_PROFILE_ID_PATTERN = /^[A-Z][A-Z0-9_]{2,63}$/;
export const MANIFEST_DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;

function unwrap<T>(body: unknown): T {
  if (body && typeof body === "object" && "data" in body && "success" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export async function fetchReleaseProfile(profileId: string): Promise<ReleaseProfileView> {
  const { data } = await backendApi.get(
    `/platform/release/profiles/${encodeURIComponent(profileId)}`,
  );
  return unwrap<ReleaseProfileView>(data);
}

export async function submitReleaseTransition(
  profileId: string,
  request: ReleaseTransitionRequest,
): Promise<ReleaseTransitionResult> {
  const { data } = await backendApi.post(
    `/platform/release/profiles/${encodeURIComponent(profileId)}/transitions`,
    request,
    { headers: { "Idempotency-Key": request.intent_id } },
  );
  return unwrap<ReleaseTransitionResult>(data);
}

/** Map a backend error envelope to a stable code (never by HTTP status alone). */
export function releaseErrorCode(error: unknown): string | null {
  const response = (error as { response?: { data?: unknown } })?.response;
  const body = response?.data as
    | { code?: unknown; error?: { code?: unknown } }
    | undefined;
  const code = body?.error?.code ?? body?.code;
  return typeof code === "string" ? code : null;
}
