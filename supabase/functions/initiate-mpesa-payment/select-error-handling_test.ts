// Regression: supabase-js SELECTs resolve `{ data, error }`; they do not throw.
// The three subscription-payment initiators used null data as a 403/404 without
// checking the accompanying error, so a database outage fabricated an auth or
// not-found verdict. These wiring checks pin the error branch before each empty
// result branch for profile, roles, and invoice reads.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/initiate-mpesa-payment/select-error-handling_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { paymentPrecheckUnavailable } from "../_shared/payment-precheck.ts";

const initiators = [
  "initiate-airtel-payment",
  "initiate-mpesa-payment",
  "initiate-mtn-payment",
] as const;

const sources = new Map<string, string>();
for (const initiator of initiators) {
  sources.set(
    initiator,
    await Deno.readTextFile(
      new URL(`../${initiator}/index.ts`, import.meta.url),
    ),
  );
}

Deno.test("resolved precheck errors have one retryable response contract", async () => {
  const response = paymentPrecheckUnavailable({
    "Access-Control-Allow-Origin": "https://example.test",
  });
  assertEquals(response.status, 503);
  assertEquals(await response.json(), {
    error: "Could not verify payment details; please retry",
    code: "PAYMENT_PRECHECK_FAILED",
  });
});

for (const initiator of initiators) {
  const source = sources.get(initiator)!;

  Deno.test(`${initiator}: profile read error is not fabricated as Forbidden`, () => {
    const profileBindingAt = source.indexOf("const { data: userProfile");
    const roleReadAt = source.indexOf('.from("user_roles")', profileBindingAt);
    const segment = source.slice(profileBindingAt, roleReadAt);
    const errorAt = segment.indexOf("if (profileError)");
    const emptyAt = segment.indexOf("if (!userProfile?.tenant_id)");

    assert(profileBindingAt >= 0 && roleReadAt > profileBindingAt);
    assert(segment.includes("error: profileError"));
    assert(
      segment.includes(".maybeSingle()"),
      "a missing profile must be data:null/error:null, not a .single() error",
    );
    assert(
      errorAt >= 0 && emptyAt > errorAt,
      "the resolved SELECT error must 503 before an empty profile can 403",
    );
    assert(segment.includes("paymentPrecheckUnavailable"));
  });

  Deno.test(`${initiator}: role read error is not fabricated as Forbidden`, () => {
    const roleBindingAt = source.indexOf("const { data: callerRoles");
    const allowlistAt = source.indexOf("const hasFinanceRole", roleBindingAt);
    const segment = source.slice(roleBindingAt, allowlistAt);

    assert(roleBindingAt >= 0 && allowlistAt > roleBindingAt);
    assert(segment.includes("error: rolesError"));
    assert(
      segment.includes("if (rolesError)") &&
        segment.includes("paymentPrecheckUnavailable"),
      "a failed role SELECT must 503 before null data becomes an empty role set",
    );
  });

  Deno.test(`${initiator}: invoice read error is not fabricated as not found`, () => {
    const invoiceBindingAt = source.indexOf("const { data: invoice");
    const paymentReadAt = source.indexOf(
      '.from("subscription_payments")',
      invoiceBindingAt,
    );
    const segment = source.slice(invoiceBindingAt, paymentReadAt);
    const errorAt = segment.indexOf("if (invoiceError)");
    const emptyAt = segment.indexOf("if (!invoice)");

    assert(invoiceBindingAt >= 0 && paymentReadAt > invoiceBindingAt);
    assert(segment.includes("error: invoiceError"));
    assert(
      errorAt >= 0 && emptyAt > errorAt,
      "the resolved SELECT error must 503 before an empty invoice can 404",
    );
    assert(segment.includes("paymentPrecheckUnavailable"));
  });
}
