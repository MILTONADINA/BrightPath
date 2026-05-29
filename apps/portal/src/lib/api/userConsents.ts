/**
 * User Consents data layer (public.user_consents).
 *
 * Append-only, versioned GDPR consent records for Privacy Policy / Terms
 * acceptance. Captured at signup/onboarding and managed from the privacy
 * settings page.
 *
 * Why the Supabase client (not the NestJS backend) here:
 * consent is captured as part of the auth/signup flow — an auth-adjacent
 * self-service operation, the same boundary under which signup itself writes
 * via the Supabase client. The table is RLS-locked to `user_id = auth.uid()`
 * (see 20260529195500_user_consents.sql), so a user can only ever read or
 * append their own rows. This is NOT a business-data flow.
 *
 * Typing note: public.user_consents was added in the 20260529195500 migration
 * and is not yet present in the auto-generated `integrations/supabase/types.ts`
 * (that file is off-limits — CLAUDE.md rule 4). We therefore access it through
 * a locally-typed accessor (`consentsTable()`) that re-establishes full row/
 * insert type-safety without depending on the generated `Database` union. Once
 * types.ts is regenerated this accessor can be removed in favour of the native
 * typing.
 */

import { supabase } from "@/integrations/supabase/client";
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

export interface UserConsentInsert {
  user_id: string;
  tenant_id?: string | null;
  purpose: string;
  version: string;
  accepted: boolean;
  ip_address?: string | null;
}

export interface RecordConsentInput {
  userId: string;
  tenantId?: string | null;
  purpose: ConsentPurpose;
  version: string;
  accepted: boolean;
  /** Best-effort client IP for the audit trail. */
  ip?: string | null;
}

/**
 * Locally-typed query builder for the (not-yet-generated) user_consents table.
 * The cast is confined to this one function so the rest of the module stays
 * fully typed against UserConsentRow / UserConsentInsert.
 */
function consentsTable() {
  return (
    supabase as unknown as {
      from: (table: "user_consents") => {
        select: (columns: string) => {
          eq: (
            column: "user_id",
            value: string
          ) => {
            order: (
              column: "accepted_at",
              opts: { ascending: boolean }
            ) => Promise<{
              data: UserConsentRow[] | null;
              error: { message: string } | null;
            }>;
          };
        };
        insert: (values: UserConsentInsert | UserConsentInsert[]) => {
          select: (columns: string) => {
            single: () => Promise<{
              data: UserConsentRow | null;
              error: { message: string } | null;
            }>;
          };
        } & PromiseLike<{ error: { message: string } | null }>;
      };
    }
  ).from("user_consents");
}

function toInsert(input: RecordConsentInput): UserConsentInsert {
  return {
    user_id: input.userId,
    tenant_id: input.tenantId ?? null,
    purpose: input.purpose,
    version: input.version,
    accepted: input.accepted,
    ip_address: input.ip ?? null,
  };
}

/**
 * Fetch the full consent history for a user, newest first. The caller derives
 * "current" consent as the first row per purpose.
 */
export async function fetchUserConsents(
  userId: string
): Promise<UserConsentRow[]> {
  const { data, error } = await consentsTable()
    .select("*")
    .eq("user_id", userId)
    .order("accepted_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data ?? [];
}

/**
 * Append a single consent record (accept or withdraw). The table is
 * append-only — withdrawal is recorded as a new row with accepted = false.
 */
export async function recordConsent(
  input: RecordConsentInput
): Promise<UserConsentRow> {
  const { data, error } = await consentsTable()
    .insert(toInsert(input))
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Failed to record consent");
  return data;
}

/**
 * Append multiple consent records in one round-trip (used at signup to record
 * all required acceptances together).
 */
export async function recordConsents(
  inputs: RecordConsentInput[]
): Promise<void> {
  if (inputs.length === 0) return;

  const { error } = await consentsTable().insert(inputs.map(toInsert));
  if (error) throw new Error(error.message);
}
