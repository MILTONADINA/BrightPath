import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  canonicalPaymentDate,
  directPaymentStudent,
} from "./receipt-identity.ts";

const source = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

Deno.test("payment query selects canonical identity without requiring an invoice", () => {
  const query = source.slice(
    source.indexOf('.from("payments")'),
    source.indexOf(".maybeSingle()") + 14,
  );
  assert(
    query.includes("student_id") && query.includes("receipt_number") &&
      query.includes("payment_date") &&
      /student:students(?:!inner)?\([^)]*profile_id[^)]*\)/s.test(query) &&
      query.includes('.eq("student.tenant_id", tenantId)'),
    "receipt query must select direct payment identity and student ownership",
  );
  assertFalse(
    query.includes("invoice:invoices("),
    "an optional invoice must not gate a payment receipt",
  );
});

Deno.test("student and parent ownership follows payment.student_id", () => {
  const ownership = source.slice(
    source.indexOf("if (!callerPrivileged)"),
    source.indexOf("// Get tenant info"),
  );
  assert(
    ownership.includes("payment.student_id") &&
      ownership.includes("receiptStudent?.profile_id"),
    "ownership must use the required direct payment/student relationship",
  );
  assertFalse(
    ownership.includes("payment.invoice"),
    "invoice-less manual payments must retain student/parent access",
  );
});

Deno.test("receipt output uses stored number and payment date", () => {
  const rendering = source.slice(
    source.indexOf("const receiptHtml"),
    source.indexOf("} catch (error)"),
  );
  const canonicalNumberUses = rendering.match(
    /receipt_number: payment\.receipt_number/g,
  ) ?? [];
  assert(
    canonicalNumberUses.length === 2 &&
      rendering.includes("canonicalPaymentDate(payment.payment_date)") &&
      rendering.includes("date: canonicalPaymentDate"),
    "receipt HTML and response must use canonical stored fields",
  );
  assertFalse(
    rendering.includes("RCP-${") || rendering.includes("payment.created_at"),
    "receipt identity/date must never be synthesized from UUID or creation time",
  );
});

Deno.test("backdated @db.Date values are preserved without timezone conversion", () => {
  assertEquals(canonicalPaymentDate("2025-12-31"), "2025-12-31");
  assertEquals(canonicalPaymentDate("2025-12-31T00:00:00.000Z"), "2025-12-31");
  assertEquals(canonicalPaymentDate("2025-02-31"), "");
  assertEquals(canonicalPaymentDate(null), "");
});

Deno.test("direct student embeds work for runtime objects and generated array types", () => {
  const student = {
    first_name: "Amina",
    last_name: "Diallo",
    admission_number: "ADM-1",
    profile_id: "profile-1",
  };
  assertEquals(directPaymentStudent(student), student);
  assertEquals(directPaymentStudent([student]), student);
  assertEquals(directPaymentStudent(null), null);
});
