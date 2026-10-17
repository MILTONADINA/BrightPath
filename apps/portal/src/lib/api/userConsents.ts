/**
 * User Consents data layer (public.user_consents).
 *
 * Append-only, versioned GDPR consent records for Privacy Policy / Terms
 * acceptance. Captured at signup/onboarding and managed from the privacy
 * settings page.
 *
 * All reads/writes use the canonical NestJS API. The backend derives user and
 * tenant identity from the signed JWT; the browser cannot choose either field.
 * This keeps signup consent inside the same API boundary as every other
 * application record while preserving the table's append-only history.
 */

import { backendApi } from "@/lib/api/backendApi";
import type { ConsentPurpose } from "@/lib/constants/consents";

export interface UserConsentRow {
  id: string;
  user_id: string;
  tenant_id: string | null;
  purpose: string;
  version: string;
  accepted: boolean;
  accepted_at: string;
  ip_address: string | null;
  created_at: string;
}

export interface RecordConsentInput {
  purpose: ConsentPurpose;
  version: string;
  accepted: boolean;
}

function toRequest(input: RecordConsentInput) {
  return {
    purpose: input.purpose,
    version: input.version,
    accepted: input.accepted,
  };
}

/**
 * Fetch the full consent history for a user, newest first. The caller derives
 * "current" consent as the first row per purpose.
 */
export async function fetchUserConsents(): Promise<UserConsentRow[]> {
  const { data } = await backendApi.get<UserConsentRow[]>("/consents/history");
  return data;
}

/**
 * Append a single consent record (accept or withdraw). The table is
 * append-only — withdrawal is recorded as a new row with accepted = false.
 */
export async function recordConsent(
  input: RecordConsentInput
): Promise<UserConsentRow> {
  const { data } = await backendApi.post<UserConsentRow[]>(
    "/consents/history",
    { consents: [toRequest(input)] }
  );
  if (!data[0]) throw new Error("Failed to record consent");
  return data[0];
}

/**
 * Append multiple consent records in one round-trip (used at signup to record
 * all required acceptances together).
 */
export async function recordConsents(
  inputs: RecordConsentInput[]
): Promise<void> {
  if (inputs.length === 0) return;

  await backendApi.post("/consents/history", {
    consents: inputs.map(toRequest),
  });
}
