import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("student reports distinguish authorization/read outages from absent rows", () => {
  assert(src.includes("data: callerRoles, error: callerRolesError"));
  assert(src.includes("if (callerRolesError)"));
  assert(src.includes("if (studentError)"));
  assert(src.includes("if (!student)"));
  assert(src.indexOf("if (studentError)") < src.indexOf("if (!student)"));
  assert(src.includes("data: link, error: linkError"));
  assert(src.includes("if (linkError)"));
  assert(src.includes("return reportReadUnavailable(req)"));
});
