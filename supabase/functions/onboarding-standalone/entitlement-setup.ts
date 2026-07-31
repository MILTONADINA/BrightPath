import { rollbackStandaloneOnboarding } from "./rollback.ts";

// deno-lint-ignore no-explicit-any
type EntitlementClient = { from(table: string): any };

interface StandaloneEntitlementParams {
  tenantId: string;
  userId: string;
  planId?: string;
  now?: Date;
}

/**
 * Complete the requested entitlement bootstrap or compensate the earlier
 * profile/role/tenant writes. A half-configured tenant must not be reported as
 * successfully onboarded because the re-onboarding guard would make the state
 * impossible for the user to retry.
 */
export async function initializeStandaloneEntitlements(
  client: EntitlementClient,
  params: StandaloneEntitlementParams,
): Promise<void> {
  const { error: settingsError } = await client.from("tenant_settings").insert([
    {
      tenant_id: params.tenantId,
      setting_category: "session",
      settings: { timeout_minutes: 60 },
    },
    {
      tenant_id: params.tenantId,
      setting_category: "notification",
      settings: { email_enabled: true, sms_enabled: true },
    },
  ]);
  if (settingsError) {
    await compensate(client, params);
    throw new Error(
      `Failed to create default tenant settings: ${settingsError.message}`,
    );
  }

  if (!params.planId) return;

  const now = params.now ?? new Date();
  const { error: planError } = await client.from("tenant_plans").insert({
    tenant_id: params.tenantId,
    plan_id: params.planId,
    status: "trial",
    expires_at: new Date(
      now.getTime() + 14 * 24 * 60 * 60 * 1000,
    ).toISOString(),
  });
  if (planError) {
    await compensate(client, params);
    throw new Error(`Failed to record tenant plan: ${planError.message}`);
  }
}

function compensate(
  client: EntitlementClient,
  params: StandaloneEntitlementParams,
): Promise<void> {
  return rollbackStandaloneOnboarding(client, {
    tenantId: params.tenantId,
    userId: params.userId,
    resetProfile: true,
  });
}
