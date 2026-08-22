import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("student reports distinguish authorization/read outages from absent rows", () => {
  assert(src.includes("data: callerRoles, error: callerRolesError"));
  assert(src.includes("if (callerRolesError)"));
  assert(src.includes("if (studentError)"));
  assert(src.includes("if (!student)"));
  assert(src.indexOf("if (studentError)") < src.indexOf("if (!student)"));
  assert(
    src.includes(
      "const currentEnrollment = await loadCurrentStudentEnrollment(",
    ),
  );
  assert(src.includes("if (currentEnrollment.error)"));
  // F1152: the parent-link proof moved into _shared/guardian-link.ts, which
  // resolves { ok: false, error } instead of throwing — the caller must still
  // separate a failed read from "not linked" (INV-CONC-003).
  assert(src.includes("const link = await isGuardianLinkedToStudent("));
  assert(src.includes("if (!link.ok)"));
  assert(src.includes("return reportReadUnavailable(req)"));
});
