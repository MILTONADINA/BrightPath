import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("admitted students use the canonical tenant-atomic backend contract", () => {
  const start = source.indexOf(
    'await invokeCanonicalProvisioning(\n              "students/provisioned-account"',
  );
  const end = source.indexOf("studentCreated = true", start);
  assert(
    start >= 0 && end > start,
    "canonical admitted-student call must exist",
  );
  const call = source.slice(start, end);
  for (
    const field of [
      "profile_id: authData.user.id",
      "organization_id: organizationId",
      "first_name: firstName",
      "last_name: lastName",
      "admission_number: userRecord.admission_number",
      "date_of_birth: dateOfBirth",
      "gender",
      "enrollment_date: tenantCalendarDay",
    ]
  ) {
    assert(call.includes(field), `canonical payload must include ${field}`);
  }
  assert(call.includes("`bulk-create-student:${attempt.id}`"));
  assert(
    !/\.from\(["']students["']\)\s*\.insert/.test(source),
    "Edge must not bypass canonical student quota/consent enforcement",
  );
});

Deno.test("a lost canonical response keeps the account saga open", () => {
  const pending = source.indexOf(
    "error instanceof CanonicalProvisioningReconciliationRequired",
  );
  const compensation = source.indexOf("if (provisioned && attempt)", pending);
  assert(pending >= 0 && compensation > pending);
  const branch = source.slice(pending, compensation);
  assert(branch.includes("results.reconciliation_required.push"));
  assert(branch.includes("reconciliation_id: attempt.id"));
  assert(branch.includes("stage: attempt.metadata.stage"));
  assert(branch.includes("continue;"));
});

Deno.test("the account attempt is durable before Auth and the canonical domain call", () => {
  const attempt = source.indexOf("await beginProvisioningAttempt(");
  const auth = source.indexOf("await provisionAuthIdentity(", attempt);
  const student = source.indexOf(
    '"students/provisioned-account"',
    auth,
  );
  assert(attempt >= 0 && attempt < auth && auth < student);
});

Deno.test("a definite canonical refusal compensates only rows that materialized", () => {
  assert(
    source.includes("student: provisioned!.student === true"),
    "a pre-student refusal must not invent an FK-blocking student row",
  );
  assert(
    !source.includes('student: userRecord.role === "student"'),
    "requested role is not proof that the canonical student transaction committed",
  );
});
