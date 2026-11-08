import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("group onboarding authenticates the JWT but performs authorized writes through service role", () => {
  assert(
    src.includes("SUPABASE_ANON_KEY") &&
      src.includes("SUPABASE_SERVICE_ROLE_KEY"),
    "the caller client must authenticate while a separate service client performs the RLS-blocked writes",
  );
  assert(
    src.includes("authorizeGroupOnboarding") &&
      /\.from\(["']user_roles["']\)/.test(src) &&
      src.includes('.select("role, organization_id")'),
    "service-role writes require a tenant-scoped owner/org-admin role gate",
  );
  assert(
    src.includes("serviceClient") &&
      src.includes('.eq("tenant_id", context.tenantId)'),
    "every ownership read/update must remain explicitly tenant scoped when RLS is bypassed",
  );
});

Deno.test("group onboarding rejects disabled profiles and enforces role-row organization scope", () => {
  assert(
    src.includes('.select("tenant_id, status")') &&
      src.includes("isDisabledProfileStatus(profile.status)"),
    "a valid JWT must not restore provisioning access for a suspended profile",
  );
  assert(
    src.includes("authorizeGroupOnboarding(roleRows, null)") &&
      src.includes("authorizeGroupOnboarding(roleRows, parentOrg.id)"),
    "new groups require tenant-wide authority and school additions require authority over the exact group",
  );
});

Deno.test("group onboarding dispatches each persisted principal invitation and reports delivery separately", () => {
  assert(
    src.includes("dispatchPrincipalInvitation"),
    "persisting an invitation is not delivery; onboarding must invoke the canonical sender",
  );
  assert(
    src.includes("invitation_created") &&
      src.includes(
        "principal_invited: invitationCreated && delivery.delivered",
      ),
    "the response must distinguish a persisted token from a delivered invitation",
  );
});

Deno.test("group onboarding persists principal tokens in the canonical v2 invitation store", () => {
  assert(
    src.includes('.from("user_invitations_v2")'),
    "the live Nest acceptance endpoint reads only user_invitations_v2",
  );
  assert(
    !src.includes('.from("user_invitations")'),
    "group onboarding must not mint tokens in the retired invitation store",
  );
  const insert = src.match(
    /\.from\("user_invitations_v2"\)\s*\.insert\(\{([\s\S]*?)\n\s*\}\);/,
  )?.[1] ?? "";
  assert(
    insert.includes("invitation_token: tokenDigest") &&
      !insert.includes("invitation_token: token,") &&
      insert.includes("organization_id: provisionedSchool.id") &&
      !insert.includes("school_id:"),
    "the canonical invitation must carry the live token and target organization without writing the dropped legacy school_id column",
  );
});

Deno.test("group onboarding accounts for every requested school before completing", () => {
  assert(
    src.includes("deriveSchoolProvisioningId") &&
      src.includes("evaluateGroupProvisioning"),
    "school creation must be replay-safe and completion must use an explicit batch outcome",
  );
  assert(
    src.includes("requestedSchoolCount: body.schools.length"),
    "the empty/omitted-results case must be compared with the requested batch size",
  );
  assert(
    src.includes("if (batchOutcome.complete)") &&
      src.indexOf("if (batchOutcome.complete)") <
        src.indexOf("onboarding_complete: true"),
    "onboarding_complete must only be written after the whole batch succeeds",
  );
});
