import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

Deno.test("execute validates the complete batch before reservation and row effects", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const validationAt = source.indexOf("validateImportRows(");
  const reservationAt = source.indexOf("reserveIdempotency(");
  const loopAt = source.indexOf("for (let i = 0; i < data.length; i++)");
  assert(validationAt >= 0 && validationAt < reservationAt);
  assert(reservationAt < loopAt);
});

Deno.test("staff resolves the hire date before invoking canonical provisioning", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const staff = source.slice(source.indexOf("async function importStaff("));
  const hireDateAt = staff.indexOf(
    "const hireDate = resolveOptionalImportDate(",
  );
  const canonicalAt = staff.indexOf("await invokeCanonicalProvisioning(");
  assert(hireDateAt >= 0 && hireDateAt < canonicalAt);
  assert(staff.includes("hireDate,"));
  assert(!staff.includes(".createUser({"));
});
