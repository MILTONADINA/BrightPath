// Regression test for the R78 dedup-log gap: the fee_reminder_logs insert was
// UNCHECKED, and this insert is — by the function's own admission — the ONLY
// same-day dedup backstop (fee_reminder_logs has no unique constraint; the
// priorSent guard reads status='sent' rows). supabase-js RESOLVES with
// { error } and never throws, so a failed insert silently vanished: the next
// cron tick found no 'sent' row, re-sent the SMS/email to the parent, and the
// tenant was billed again for every repeat.
//
// The fix routes the write through persistReminderLog, which inspects
// { error }, retries the insert ONCE (transient-blip window), and on
// persistent failure records a CRITICAL entry in the run's errors array so the
// duplicate-send risk is visible in the response payload — never silent. A
// run-level 5xx is deliberately NOT used: the send already happened, so a cron
// retry of the whole run would re-send every reminder whose log row failed —
// the exact harm the row exists to prevent.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/process-fee-reminders/persist-reminder-log_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { persistReminderLog } from "./index.ts";

const ROW = {
  tenant_id: "tenant-1",
  rule_id: "rule-1",
  invoice_id: "inv-1",
  student_id: "stu-1",
  channel: "sms",
  status: "sent",
  sent_at: "2026-07-25T06:00:00.000Z",
  created_at: "2026-07-25T06:00:00.000Z",
};

// errs[i] is the { error } resolved by the i-th insert attempt (last value
// repeats). supabase-js RESOLVES with { error }; it never throws.
function makeClient(errs: ({ message: string } | null)[]) {
  const attempts: Record<string, unknown>[] = [];
  const client = {
    from(table: string) {
      assertEquals(table, "fee_reminder_logs");
      return {
        insert(row: Record<string, unknown>) {
          attempts.push(row);
          const error = errs[Math.min(attempts.length - 1, errs.length - 1)] ??
            null;
          return Promise.resolve({ data: null, error });
        },
      };
    },
  };
  return { client, attempts };
}

Deno.test("clean insert persists on the first attempt and records no error", async () => {
  const { client, attempts } = makeClient([null]);
  const errors: string[] = [];
  const ok = await persistReminderLog(client as never, ROW, errors);
  assertEquals(ok, true);
  assertEquals(attempts.length, 1);
  assertEquals(errors, []);
});

Deno.test("a transient { error } is retried once and succeeds silently", async () => {
  const { client, attempts } = makeClient([
    { message: "connection reset" },
    null,
  ]);
  const errors: string[] = [];
  const ok = await persistReminderLog(client as never, ROW, errors);
  assertEquals(ok, true);
  assertEquals(attempts.length, 2);
  assertEquals(errors, []);
});

Deno.test("a persistent { error } returns false and surfaces a CRITICAL duplicate-send-risk entry", async () => {
  const { client, attempts } = makeClient([
    { message: "permission denied for table fee_reminder_logs" },
  ]);
  const errors: string[] = [];
  const ok = await persistReminderLog(client as never, ROW, errors);
  assertEquals(ok, false);
  assertEquals(attempts.length, 2, "the insert must be retried exactly once");
  assertEquals(errors.length, 1);
  assert(errors[0].includes("CRITICAL"), "failure must be flagged CRITICAL");
  assert(errors[0].includes("inv-1"), "failure must name the invoice");
  assert(
    errors[0].includes("re-send"),
    "failure must call out the duplicate-send risk",
  );
});

Deno.test("the dispatch loop claims before provider delivery and finalizes afterward", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const claim = src.indexOf("await claimReminderDelivery(supabase");
  const dispatch = src.indexOf("await sendReminder(supabase");
  const finalize = src.indexOf("await finalizeReminderClaim(");
  assert(
    claim >= 0 && dispatch > claim && finalize > dispatch,
    "the atomic claim must precede provider dispatch and be finalized afterward",
  );
  assert(
    !src.includes('const { data: priorSent } = await supabase'),
    "the nonatomic read-then-send dedup path must be gone",
  );
});
