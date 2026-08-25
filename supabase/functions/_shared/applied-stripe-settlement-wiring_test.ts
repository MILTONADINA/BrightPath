import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

async function repoFile(relative: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../../../${relative}`, import.meta.url),
  );
}

Deno.test("INV-CONTRACT-008: shipped Stripe settlement has no unapplied RPC caller", async () => {
  const production = await Promise.all([
    repoFile("supabase/functions/create-stripe-payment-intent/index.ts"),
    repoFile(
      "supabase/functions/create-stripe-payment-intent/subscription-collection-rpc.ts",
    ),
    repoFile("supabase/functions/stripe-webhook/index.ts"),
    repoFile("supabase/functions/stripe-webhook/stripe-financial-lifecycle.ts"),
  ]);
  const source = production.join("\n");
  const retired = [
    ["reserve", "stripe", "subscription", "collection"].join("_"),
    ["reconcile", "stripe", "subscription", "payment"].join("_"),
    ["apply", "stripe", "financial", "effect"].join("_"),
  ];
  for (const functionName of retired) {
    assertEquals(source.includes(functionName), false, functionName);
  }
  assertEquals(source.includes("missing-database-contract"), false);
  assert(source.includes("createCanonicalStripeSettlementClient"));
});

Deno.test("INV-CONTRACT-008: relay SQL stays inside the immutable applied catalog", async () => {
  const queries = await repoFile(
    "backend/src/finance/stripe-settlement.queries.ts",
  );
  const controller = await repoFile(
    "backend/src/finance/stripe-settlement.controller.ts",
  );
  const module = await repoFile("backend/src/finance/finance.module.ts");
  assertEquals(queries.includes("stripe_financial_effects"), false);
  assertEquals(queries.includes("balance ="), false);
  assertEquals(
    /UPDATE public\.subscription_payments[\s\S]{0,260}updated_at/.test(
      queries,
    ),
    false,
  );
  assert(queries.includes("public.webhook_logs"));
  assert(queries.includes("payment.tenant_id ="));
  assert(controller.includes("@ApiExcludeController()"));
  assert(controller.includes("@UseGuards(ServiceRoleBearerGuard)"));
  assert(module.includes("StripeSettlementController"));
  assert(module.includes("StripeSettlementService"));
});
