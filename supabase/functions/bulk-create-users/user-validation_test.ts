import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { validateBulkUserBatch } from "./user-validation.ts";

const VALID_STUDENT = {
  email: " learner@example.test ",
  username: " learner-1 ",
  full_name: " Ada Njeri ",
  role: "student",
  admission_number: " ADM-1 ",
  date_of_birth: " 2012-04-03 ",
  gender: " female ",
};

Deno.test("batch validation rejects a numeric student date before provisioning", () => {
  const result = validateBulkUserBatch([
    { ...VALID_STUDENT, date_of_birth: 40334 },
  ]);

  assertEquals(result.valid, []);
  assertEquals(result.errors, [{
    email: "learner@example.test",
    error: "date_of_birth must be a string",
  }]);
});

Deno.test("batch validation is total over malformed JSON records", () => {
  const result = validateBulkUserBatch([
    null,
    42,
    {
      email: "person@example.test",
      username: [],
      full_name: "Person One",
      role: "teacher",
    },
    {
      email: "person2@example.test",
      username: "p2",
      full_name: "Person Two",
      role: "owner",
    },
  ]);

  assertEquals(result.valid, []);
  assertEquals(result.errors.map((entry) => entry.email), [
    "unknown",
    "unknown",
    "person@example.test",
    "person2@example.test",
  ]);
});

Deno.test("valid records are normalized without changing optional student behavior", () => {
  const result = validateBulkUserBatch([
    VALID_STUDENT,
    {
      email: "future@example.test",
      username: "future",
      full_name: "Future Student",
      role: "student",
    },
  ]);

  assertEquals(result.errors, []);
  assertEquals(result.valid[0], {
    email: "learner@example.test",
    username: "learner-1",
    full_name: "Ada Njeri",
    role: "student",
    admission_number: "ADM-1",
    date_of_birth: "2012-04-03",
    gender: "female",
  });
  assertEquals(result.valid[1].admission_number, undefined);
});

Deno.test("the complete batch is normalized before auth and unexpected failures roll back", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const validationAt = source.indexOf("validateBulkUserBatch(users)");
  const authAt = source.indexOf(".createUser({");
  assert(validationAt >= 0 && validationAt < authAt);
  // The loop may carry the record's batch position (INV-SEC-005: the log line
  // names `record #n`, never the account's email) — what matters here is that
  // it iterates the VALIDATED batch, not the raw request array.
  assert(
    /for \(\s*(?:const \[recordIndex, userRecord\]|const userRecord) of validatedUsers\.valid(?:\.entries\(\))?\s*\)/
      .test(source),
    "the provisioning loop must iterate the validated batch",
  );
  assert(source.includes("if (provisioned)"));
  // F1142: the catch-all still compensates the whole `provisioned` set, now
  // through the wrapper that removes the FK-blocking students row before the
  // shared helper's auth gate (see student-rollback.ts).
  assert(
    source.includes(
      "await rollbackProvisionedUserWithStudent(supabase, provisioned)",
    ),
  );
});
