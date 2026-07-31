import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { feeReminderRunOutcome } from "./run-result.ts";

Deno.test("R97-44: every selected rule failing before delivery is retryable", () => {
  assertEquals(
    feeReminderRunOutcome({
      selectedRules: 3,
      processedRules: 0,
      remindersSent: 0,
      remindersFailed: 0,
      errors: 3,
    }),
    { success: false, status: 503 },
  );
});

Deno.test("R97-44: all attempted providers failing is retryable", () => {
  assertEquals(
    feeReminderRunOutcome({
      selectedRules: 2,
      processedRules: 2,
      remindersSent: 0,
      remindersFailed: 4,
      errors: 4,
    }),
    { success: false, status: 503 },
  );
});

Deno.test("R97-44: an empty successful run does not create a retry storm", () => {
  assertEquals(
    feeReminderRunOutcome({
      selectedRules: 2,
      processedRules: 2,
      remindersSent: 0,
      remindersFailed: 0,
      errors: 0,
    }),
    { success: true, status: 200 },
  );
  assertEquals(
    feeReminderRunOutcome({
      selectedRules: 0,
      processedRules: 0,
      remindersSent: 0,
      remindersFailed: 0,
      errors: 0,
    }),
    { success: true, status: 200 },
  );
});

Deno.test("R97-44: partial delivery remains a completed run with visible errors", () => {
  assertEquals(
    feeReminderRunOutcome({
      selectedRules: 2,
      processedRules: 2,
      remindersSent: 1,
      remindersFailed: 1,
      errors: 1,
    }),
    { success: true, status: 200 },
  );
});

Deno.test("R97-44: handler uses the computed success flag and status", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(source.includes("feeReminderRunOutcome"), true);
  assertEquals(source.includes("success: runOutcome.success"), true);
  assertEquals(source.includes("status: runOutcome.status"), true);
});
