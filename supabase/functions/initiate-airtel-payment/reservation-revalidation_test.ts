// Wiring regression for F1264 on the Airtel initiator: the invoice status and
// completed coverage are read BEFORE the per-invoice lock and the single
// 'pending'-scoped reservation, so a settlement committing in that window frees
// the slot and leaves `amount` stale. Airtel must therefore re-derive the
// balance once the reservation is held and refuse to dispatch a second live
// collection. Behaviour of the shared decision helper is covered by
// ../initiate-mpesa-payment/outstanding-revalidation_test.ts.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/initiate-airtel-payment/reservation-revalidation_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("initiate-airtel-payment revalidates after reserving and before the collection call", () => {
  const reserveAt = src.indexOf("reserveSubscriptionCollection({");
  const revalidateAt = src.indexOf("revalidateReservedOutstanding({");
  const dispatchAt = src.indexOf("/merchant/v1/payments/");
  assert(reserveAt > 0, "the reservation must exist");
  assert(
    revalidateAt > reserveAt,
    "revalidation must run AFTER the pending row is held",
  );
  assert(
    dispatchAt > revalidateAt,
    "revalidation must run BEFORE the live Airtel collection request",
  );
});

Deno.test("the Airtel revalidation compares the reserved balance and re-reads the tenant invoice", () => {
  const revalidateAt = src.indexOf("revalidateReservedOutstanding({");
  const block = src.slice(revalidateAt, revalidateAt + 900);
  assert(
    block.includes("expectedOutstanding: outstandingAmount"),
    "the reserved outstanding balance must be the compared expectation",
  );
  assert(
    block.includes('.from("subscription_invoices")') &&
      block.includes('.eq("tenant_id", userTenantId ?? "")'),
    "the invoice re-read must stay tenant-scoped (service_role bypasses RLS)",
  );
  assert(
    block.includes('.eq("status", "completed")'),
    "the coverage re-read must mirror the pre-read's completed filter",
  );
});

Deno.test("an aborted Airtel revalidation retires the reservation and returns the mapped failure", () => {
  const revalidateAt = src.indexOf("revalidateReservedOutstanding({");
  const dispatchAt = src.indexOf("/merchant/v1/payments/");
  const retireAt = src.indexOf("Airtel reservation revalidation", revalidateAt);
  assert(
    retireAt > revalidateAt && retireAt < dispatchAt,
    "the reservation it took must be retired before returning",
  );
  assert(
    src.lastIndexOf("retireDefiniteFailure(", retireAt) > revalidateAt,
    "the revalidation abort must call retireDefiniteFailure",
  );
  const failureAt = src.indexOf(
    "reservationRevalidationFailure(revalidation)",
    revalidateAt,
  );
  assert(
    failureAt > revalidateAt && failureAt < dispatchAt,
    "the abort must return the mapped failure response before dispatch",
  );
});
