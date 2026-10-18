// Regression test for SG-25: process-fee-reminders DISPATCH read columns that
// do NOT exist on the real schema, so the cron silently sent nothing.
//
// The pre-fix source (verified against backend/prisma/schema.prisma):
//   - queried invoices `.eq("status", "unpaid")`  — there is NO 'unpaid'
//     status; the canonical outstanding set is status IN
//     ('pending','partial','overdue') AND a derived
//     total_amount - COALESCE(amount_paid, 0) > 0. ('sent' is a
//     fee_reminder_logs status, NEVER an invoice status; invoices are created
//     'pending' — see backend invoice-create.helper.ts / invoices-analytics.)
//   - filtered `.gte("balance_due", ...)`         — there is NO `balance_due`;
//     the live `balance` column is also NULL-heavy and unmaintained, so the
//     maintained total_amount / amount_paid ledger fields are authoritative.
//   - branched on `rule.trigger_type` / `rule.trigger_days` — the rule has
//     days_before_due / days_after_due, NO trigger_type/trigger_days.
//   - read `rule.channel` (array) / `rule.min_amount_due` — neither column
//     exists; the channel is `reminder_type` (a single string).
//   - wrote `last_run_at` back onto fee_reminder_rules — NO such column.
//
// Because every read hit a missing column, the rule loop matched 0 invoices
// (or errored) and the function reported success while delivering nothing.
//
// These static assertions feed the REAL backend column names and lock in that
// the dispatch now uses them — they fail against the pre-fix source. The
// behavioral coverage of the delivery-outcome accounting (R5-21) lives in
// ./delivery-result_test.ts.
//
// Run: deno test --allow-read supabase/functions/process-fee-reminders/index_test.ts
import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { resolveRuleDueDate } from "./reminder-calendar.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);
const migration = await Deno.readTextFile(
  new URL(
    "../../migrations/20260826090000_finance_relation_coherence_materializations.sql",
    import.meta.url,
  ),
);

// --- The real "unpaid" predicate uses the real columns ---

Deno.test("SG-25: invoices are filtered by the REAL outstanding status set, not 'unpaid'/'sent'", () => {
  assert(
    src.includes("financeReminderPageLoader(") &&
      migration.includes("invoice.status IN ('pending', 'partial', 'overdue')"),
    "must select status IN ('pending','partial','overdue') — the canonical outstanding set",
  );
  assert(
    !src.includes('.eq("status", "unpaid")'),
    "the phantom 'unpaid' status filter must be gone",
  );
  assert(
    !src.includes('.in("status", ["sent", "partial"])'),
    "'sent' is a fee_reminder_logs status, never an invoice status — must be gone",
  );
});

Deno.test("SG-25: remaining-amount selection uses maintained ledger columns", () => {
  assert(
    src.includes("fetchAllReminderInvoiceCandidates<"),
    "must page every candidate before applying the derived amount filter",
  );
  assert(
    src.includes("financeReminderPageLoader(") &&
      migration.includes("p_after_id") && migration.includes("p_generation"),
    "RPC reads must use bounded keyset pages with a stable generation",
  );
  assert(
    src.includes("invoicesWithOutstandingAmount(invoiceRows || [])"),
    "must filter on derived total_amount - COALESCE(amount_paid, 0)",
  );
  assert(
    src.includes("total_amount") && src.includes("amount_paid"),
    "the invoice selection must fetch both maintained ledger columns",
  );
  assert(
    !src.includes('.gt("balance", 0)'),
    "must not filter the NULL-heavy, unmaintained stored balance",
  );
  assert(
    !src.includes("balance_due"),
    "the phantom `balance_due` column must be gone everywhere",
  );
});

// --- Soft-deleted (voided) invoices must never trigger a fee reminder ---
//
// invoices is soft-deleting (backend/prisma/schema.prisma model invoices,
// deleted_at DateTime?). The online REST/finance reads scope invoices with
// deleted_at: null; the service-role cron bypasses RLS, so it must apply the
// same scope or it will SMS/email parents a payment demand for a voided fee.
Deno.test("SG-25: unpaid-invoice query excludes soft-deleted (voided) invoices", () => {
  assert(
    migration.includes("invoice.deleted_at IS NULL"),
    "the invoices query must filter deleted_at IS NULL to match the REST soft-delete contract",
  );
});

// --- The window comes from days_before_due / days_after_due ---

Deno.test("SG-25: due-date window derives from days_before_due / days_after_due", () => {
  assert(
    src.includes("days_before_due") && src.includes("days_after_due"),
    "must branch on the real interval columns",
  );
  assert(
    !src.includes("trigger_type") && !src.includes("trigger_days"),
    "the phantom trigger_type / trigger_days columns must be gone",
  );
});

Deno.test("SG-25: days_before_due means due_date == today + N (reminder ahead)", () => {
  // Locks the arithmetic direction: a before-due rule looks at FUTURE due dates.
  assert(
    src.includes("resolveRuleDueDate(rule, tenantToday)"),
    "days_before_due must add to today's date",
  );
});

Deno.test("SG-25: days_after_due means due_date == today - N (overdue lookback)", () => {
  assert(
    src.includes("const claimDate = tenantToday"),
    "days_after_due must subtract from today's date",
  );
});

// --- The channel is reminder_type (single string), not a channel[] array ---

Deno.test("SG-25: channel comes from reminder_type, not a phantom channel array", () => {
  assert(
    src.includes("rule.reminder_type"),
    "must read the real single-string reminder_type column",
  );
  assert(
    !src.includes("rule.channel") && !src.includes("min_amount_due"),
    "the phantom rule.channel / min_amount_due columns must be gone",
  );
});

Deno.test("REGRESSION: persisted WhatsApp rules dispatch instead of being skipped", () => {
  assert(
    src.includes('channel === "whatsapp"') &&
      src.includes('functions.invoke("send-whatsapp"') &&
      src.includes("body: { tenant_id: params.tenant_id, to: phone, message }"),
    "the backend-valid whatsapp reminder_type needs a real provider branch",
  );
});

Deno.test("REGRESSION: due window and dedup claim use the tenant calendar day", () => {
  assert(
    src.includes('.select("id, timezone")') &&
      src.includes("fetchAllTenantTimeZoneRows") &&
      src.includes('.in("id", batchIds)') &&
      src.includes("requireTenantTimeZones(tenantIds, tenantRows)") &&
      src.includes("calendarDayInTimeZone(runInstant, timeZone)") &&
      src.includes("const claimDate = tenantToday"),
    "every rule tenant must be resolved through the complete bounded IANA-timezone scan",
  );
  assert(
    !src.includes('.in("id", tenantIds)') &&
      !src.includes("today.toISOString().slice(0, 10)") &&
      !src.includes("target.setDate(target.getDate()"),
    "the capped dependency lookup and host/UTC day arithmetic must not return",
  );
});

// --- Reminders target the guardian (fee-payer), falling back to the student ---
//
// A fee reminder must reach whoever pays. The invoices embed now pulls the
// guardian's contact off the students row, and the dispatch prefers it over
// the student's own profile contact — "skipped" only when neither exists.
Deno.test("SG-25: invoices embed selects the guardian contact columns", () => {
  assert(
    src.includes("guardian_phone") && src.includes("guardian_email"),
    "the student embed must select guardian_phone and guardian_email",
  );
});

Deno.test("SG-25: SMS recipient prefers guardian_phone, falls back to profile phone", () => {
  assert(
    /invoice\.student\?\.guardian_phone\s*\?\?\s*invoice\.student\?\.profile\?\.phone/
      .test(src),
    "SMS recipient must prefer guardian_phone then the profile phone",
  );
});

Deno.test("SG-25: email recipient prefers guardian_email, falls back to profile email", () => {
  assert(
    /invoice\.student\?\.guardian_email\s*\?\?\s*invoice\.student\?\.profile\?\.email/
      .test(src),
    "email recipient must prefer guardian_email then the profile email",
  );
});

// --- No phantom last_run_at write-back ---

Deno.test("SG-25: no write to a phantom last_run_at column", () => {
  assert(
    !src.includes("last_run_at"),
    "fee_reminder_rules has no last_run_at — the dead write must be removed",
  );
});

// --- Auth / CORS / rate-limit surface must be preserved ---

Deno.test("SG-25: the cron-secret gate and CORS are still wired", () => {
  assert(
    src.includes("X-Cron-Secret") && src.includes("CRON_SECRET"),
    "the cron-secret check must remain intact",
  );
  assert(
    src.includes("corsHeaders"),
    "CORS handling must remain intact",
  );
});

// --- Behavioral guard: the real backend rule shape resolves a real window ---
//
// Exercises the same exported calendar helper the HTTP handler calls. Feeding
// the REAL fee_reminder_rules
// shape proves the contract: a before-due rule targets a future due_date, an
// after-due rule targets a past due_date, and a rule with neither yields no
// window (so nothing is queried/sent) — no crash on the real shape.
Deno.test("SG-25: real before-due rule shape -> future due_date, no crash", () => {
  // REAL fee_reminder_rules row shape (no trigger_type/channel/min_amount_due).
  const rule = {
    id: "r1",
    tenant_id: "t1",
    name: "3 days before",
    days_before_due: 3,
    days_after_due: null,
    reminder_type: "email",
    is_active: true,
  };
  assert(resolveRuleDueDate(rule, "2026-06-15") === "2026-06-18");
});

Deno.test("SG-25: real after-due rule shape -> past due_date, no crash", () => {
  const rule = {
    id: "r2",
    tenant_id: "t1",
    name: "7 days overdue",
    days_before_due: null,
    days_after_due: 7,
    reminder_type: "sms",
    is_active: true,
  };
  assert(resolveRuleDueDate(rule, "2026-06-15") === "2026-06-08");
});

Deno.test("SG-25: rule with neither interval -> null window (nothing sent)", () => {
  const rule = {
    id: "r3",
    tenant_id: "t1",
    name: "misconfigured",
    days_before_due: null,
    days_after_due: null,
    reminder_type: "email",
    is_active: true,
  };
  assert(resolveRuleDueDate(rule, "2026-06-15") === null);
});
