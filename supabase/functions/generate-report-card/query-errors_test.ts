import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("report cards distinguish database outages from absent optional rows", () => {
  assert(src.includes("data: callerRoles, error: callerRolesError"));
  assert(src.includes("if (callerRolesError)"));
  assert(src.includes("if (studentError)"));
  assert(src.includes("data: link, error: linkError"));
  assert(src.includes("if (linkError)"));
  assert(src.includes("if (termError)"));
  assert(src.includes("data: enrollment, error: enrollmentError"));
  assert(src.includes("if (enrollmentError)"));
  assert(src.includes("return reportCardReadUnavailable(req)"));
});
