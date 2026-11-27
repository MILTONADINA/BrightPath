// INV-SEC-005 — logs MUST NOT carry PII.
//
// bulk-create-users named the account in six retained log lines while the
// RESPONSE in the very same branches was already sanitised:
//
//   console.error(`Auth user creation failed for ${userRecord.email}:`, …)
//   console.error(`Profile creation failed for ${userRecord.email}:`, …)
//   console.error(`Role assignment failed for ${userRecord.email}:`, …)
//   console.error(`Student record creation failed for ${userRecord.email}:`, …)
//   console.error(`Account setup delivery failed for ${userRecord.email}:`, …)
//   console.error(`Failed to create user ${userRecord.email}:`, error)
//
// One roster import with duplicate rows publishes every failing importee's
// address to the Supabase dashboard log, which is retained and queryable. The
// raw `.message` still has to be logged (ops needs the constraint that fired,
// and error-leak-sanitization_test.ts requires it) — so it is redacted rather
// than dropped, because Postgres embeds the address it rejected
// (`Key (email)=(…) already exists`).
//
// Run:
//   deno test --no-lock --no-check --allow-read \
//     supabase/functions/_shared/log-redaction_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { batchRecordRef, redactPii } from "./log-redaction.ts";

const functionsDir = new URL("../", import.meta.url);

Deno.test("an address a provider echoed back never reaches the log", () => {
  assertEquals(
    redactPii(
      "duplicate key value violates unique constraint: Key (email)=(amina.tagged@school.example) already exists",
    ),
    "duplicate key value violates unique constraint: Key (email)=([redacted-email]) already exists",
  );
  assertEquals(
    redactPii(new Error("A user with email a.b+c@sub.domain.co.ke exists")),
    "A user with email [redacted-email] exists",
  );
  assertEquals(
    redactPii("SMS to +254 712 345 678 failed"),
    "SMS to [redacted-phone] failed",
  );
  // Non-PII diagnostics survive intact, or the redaction would be useless.
  assertEquals(
    redactPii({ message: 'null value in column "gender" violates not-null' }),
    'null value in column "gender" violates not-null',
  );
  // A row id is not a phone number.
  assertEquals(
    redactPii("row 6f1c2b90-0000-4000-8000-000000000000 failed"),
    "row 6f1c2b90-0000-4000-8000-000000000000 failed",
  );
});

Deno.test("a failing record stays traceable without naming the account", () => {
  assertEquals(batchRecordRef(0), "record #1");
  assertEquals(batchRecordRef(41), "record #42");
});

Deno.test("bulk-create-users logs no importee's email", async () => {
  const src = await Deno.readTextFile(
    new URL("bulk-create-users/index.ts", functionsDir),
  );
  // Comments explaining the defect are not the defect.
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");

  const leaks = [...code.matchAll(/console\.(?:error|log|warn|info)\([^;]*/gs)]
    .map((match) => match[0])
    .filter((call) => /\bemail\b/i.test(call));
  assertEquals(
    leaks,
    [],
    `edge logs must not name the account:\n${leaks.join("\n---\n")}`,
  );

  // The raw provider/database text is still logged — redacted, not dropped.
  for (
    const detail of [
      "profileInsertError.message",
      "roleError.message",
    ]
  ) {
    assert(
      new RegExp(`redactPii\\(\\s*${detail.replace(".", "\\.")}\\s*\\)`).test(
        code,
      ),
      `bulk-create-users must log a redacted ${detail}`,
    );
  }
  assert(
    /redactPii\(\s*error\s*\)/.test(code),
    "thrown Auth/canonical failures must be logged through redactPii(error)",
  );
  // And the failing row is still identifiable to whoever reads the log.
  assert(
    /batchRecordRef\(/.test(code) && /\$\{recordRef\}/.test(code),
    "a failing record must stay traceable by position",
  );
  // The CALLER still learns which of their own rows failed: the response body
  // is the one place that address belongs.
  assert(
    /results\.errors\.push\(\{[\s\S]*?email:\s*userRecord\.email/.test(code),
    "the response must still report the failing record's email",
  );
});
