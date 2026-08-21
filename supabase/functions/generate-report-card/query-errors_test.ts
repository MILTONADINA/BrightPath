import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("report cards distinguish database outages from absent optional rows", () => {
  assert(src.includes("data: callerRoles, error: callerRolesError"));
  assert(src.includes("if (callerRolesError)"));
  assert(src.includes("if (studentError)"));
  // F1152: the parent-link read moved into _shared/guardian-link.ts, which
  // returns { ok: false, error } rather than throwing — the caller must still
  // separate a failed read from "not linked" (INV-CONC-003).
  assert(src.includes("const link = await isGuardianLinkedToStudent("));
  assert(src.includes("if (!link.ok)"));
  assert(src.includes("if (termError)"));
  assert(src.includes("data: enrollment, error: enrollmentError"));
  assert(src.includes("if (enrollmentError)"));
  assert(src.includes("return reportCardReadUnavailable(req)"));
});
