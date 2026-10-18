import { isInactiveTenant } from "../_shared/edge-principal.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";

export class PasskeySessionExchangeError extends Error {
  constructor(
    readonly status: 401 | 503,
    message: string,
  ) {
    super(message);
    this.name = "PasskeySessionExchangeError";
  }
}

export interface PasskeySessionExchangeGrant {
  tokenHash: string;
  type: "magiclink";
}

/**
 * Recheck account + tenant lifecycle immediately before issuing Supabase's
 * short-lived, single-use magic-link token. The browser must redeem that token
 * through auth.verifyOtp and confirm a real session before claiming success.
 */
export async function issuePasskeySessionExchange(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  userId: string;
  credentialId: string;
  ceremonyId: string;
}): Promise<PasskeySessionExchangeGrant> {
  const { data: profile, error: profileError } = await options.db
    .from("profiles")
    .select("id, email, status, tenant_id")
    .eq("id", options.userId)
    .maybeSingle();
  if (profileError) {
    throw new PasskeySessionExchangeError(
      503,
      "Account lifecycle check unavailable",
    );
  }
  if (
    !profile || profile.id !== options.userId ||
    typeof profile.email !== "string" || !profile.email ||
    typeof profile.tenant_id !== "string" || !profile.tenant_id ||
    isDisabledProfileStatus(profile.status)
  ) {
    throw new PasskeySessionExchangeError(401, "Account is not active");
  }

  const { data: tenant, error: tenantError } = await options.db
    .from("tenants")
    .select("status, is_active")
    .eq("id", profile.tenant_id)
    .maybeSingle();
  if (tenantError) {
    throw new PasskeySessionExchangeError(
      503,
      "Tenant lifecycle check unavailable",
    );
  }
  if (isInactiveTenant(tenant)) {
    throw new PasskeySessionExchangeError(401, "Organisation is not active");
  }

  // Keep the binding parameters explicit at this trust boundary; removing the
  // verified credential/ceremony inputs must make the contract proof fail.
  if (!options.credentialId || !options.ceremonyId) {
    throw new PasskeySessionExchangeError(503, "Assertion binding unavailable");
  }

  // Issuance occurs only after the exact credential assertion and opaque
  // ceremony were atomically consumed by the caller. Supabase binds the grant
  // to this profile and enforces its one-use/expiry semantics on redemption.
  const { data, error } = await options.db.auth.admin.generateLink({
    type: "magiclink",
    email: profile.email,
  });
  const tokenHash = data?.properties?.hashed_token;
  if (error || typeof tokenHash !== "string" || !tokenHash) {
    throw new PasskeySessionExchangeError(
      503,
      "Session exchange grant unavailable",
    );
  }

  return { tokenHash, type: "magiclink" };
}
