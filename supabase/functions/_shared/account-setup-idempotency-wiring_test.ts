import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

Deno.test("every bulk-provisioned auth identity supplies its stable setup delivery key", async () => {
  const bulkCreate = await Deno.readTextFile(
    new URL("../bulk-create-users/index.ts", import.meta.url),
  );

  assertEquals(
    bulkCreate.match(/accountId:\s*authData\.user\.id/g)?.length ?? 0,
    1,
  );
  const bulkCreateSetup = bulkCreate.match(
    /await completeProvisioningWithDelivery\([\s\S]*?\n\s*\);/,
  )?.[0] ?? "";
  assert(bulkCreateSetup.includes("accountId: authData.user.id"));
  assert(bulkCreateSetup.includes("tenantId: profile.tenant_id"));
  const reconciler = await Deno.readTextFile(
    new URL(
      "../../../backend/src/queues/provisioning-attempt-reconciliation.helper.ts",
      import.meta.url,
    ),
  );
  assert(
    reconciler.includes("`account-setup:${metadata.auth_user_id}`"),
    "backend replay must derive the same stable relay key from the auth identity",
  );
});

Deno.test("persisted principal invitations use their token as a stable relay key", async () => {
  const source = await Deno.readTextFile(
    new URL("../onboarding-group/invitation-delivery.ts", import.meta.url),
  );
  assertEquals(
    source.match(/principal-invitation:\$\{invitation\.token\}/g)?.length ?? 0,
    1,
  );
  assertEquals(
    source.match(/tenant_id:\s*invitation\.tenantId/g)?.length ?? 0,
    1,
  );
});
