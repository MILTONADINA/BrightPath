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
  const effectMigration = await repoFile(
    "supabase/migrations/20260814120000_atomic_stripe_financial_lifecycle.sql",
  );
  assert(
    /const STRIPE_EFFECT_LEDGER_MIGRATION\s*=\s*['"]20260814120000_atomic_stripe_financial_lifecycle\.sql['"]/s
      .test(queries),
    "the legacy effect ledger must be pinned to its applied migration",
  );
  assert(
    /async function readLegacyEffects[\s\S]{0,1200}requireAppliedSchema\([\s\S]{0,240}STRIPE_EFFECT_LEDGER_MIGRATION,[\s\S]{0,240}\(\)\s*=>[\s\S]{0,900}FROM public\.stripe_financial_effects/s
      .test(queries),
    "the applied effect-ledger read must remain inside requireAppliedSchema",
  );
  assert(
    effectMigration.includes(
      "CREATE TABLE IF NOT EXISTS public.stripe_financial_effects",
    ),
  );
  assert(
    /UNIQUE\s*\(\s*tenant_id,\s*payment_domain,\s*payment_id,\s*effect_type,\s*effect_id\s*\)/s
      .test(effectMigration),
  );
  assert(
    /balance\s*=\s*invoice\.total_amount\s*-\s*\$\{moneyText\(invoiceAmountPaid\)\}/s
      .test(queries),
    "the canonical effect writer must persist the exact invoice balance equation",
  );
  assert(
    /UPDATE public\.subscription_payments AS payment[\s\S]{0,420}payment\.tenant_id = \$\{dto\.tenant_id\}::uuid[\s\S]{0,220}payment\.payment_reference = \$\{dto\.payment_reference\}/s
      .test(queries),
    "subscription writes must bind tenant and provider reference under the canonical lock",
  );
  assert(queries.includes("public.webhook_logs"));
  for (
    const identity of [
      "dto.tenant_id",
      "dto.payment_domain",
      "dto.payment_id",
      "p.effect_type",
      "p.effect_id",
    ]
  ) assert(queries.includes(identity), identity);
  assert(queries.includes("payment.tenant_id ="));
  assert(controller.includes("@ApiExcludeController()"));
  assert(controller.includes("@UseGuards(ServiceRoleBearerGuard)"));
  assert(module.includes("StripeSettlementController"));
  assert(module.includes("StripeSettlementService"));
});
