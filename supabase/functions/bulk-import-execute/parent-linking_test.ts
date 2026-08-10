import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildGuardianRow,
  buildStudentGuardianRow,
  requireParentLinkInput,
} from "./parent-linking.ts";

const ROW = {
  full_name: "  Jane Doe ",
  phone: " +254700000001 ",
  student_admission_number: " ADM-001 ",
  relationship: " Mother ",
  email: "jane@example.test",
};

Deno.test("parent link input requires the advertised student and guardian identity", () => {
  assertEquals(requireParentLinkInput(ROW), {
    admissionNumber: "ADM-001",
    phone: "+254700000001",
    firstName: "Jane",
    lastName: "Doe",
    relationship: "Mother",
  });
  assertThrows(
    () => requireParentLinkInput({ ...ROW, student_admission_number: " " }),
    Error,
    "student_admission_number is required",
  );
  assertThrows(
    () => requireParentLinkInput({ ...ROW, phone: undefined }),
    Error,
    "phone is required",
  );
});

Deno.test("guardian and child-link rows use the verified tenant and new identities", () => {
  const input = requireParentLinkInput(ROW);
  assertEquals(
    buildGuardianRow(input, {
      tenantId: "tenant-1",
      userId: "parent-user-1",
      email: "jane@example.test",
    }),
    {
      tenant_id: "tenant-1",
      user_id: "parent-user-1",
      first_name: "Jane",
      last_name: "Doe",
      phone_primary: "+254700000001",
      email: "jane@example.test",
    },
  );
  assertEquals(
    buildStudentGuardianRow(input, {
      tenantId: "tenant-1",
      studentId: "student-1",
      guardianId: "guardian-1",
    }),
    {
      tenant_id: "tenant-1",
      student_id: "student-1",
      guardian_id: "guardian-1",
      relationship: "Mother",
      is_primary_contact: true,
      is_emergency_contact: true,
      can_pickup: true,
    },
  );
});

Deno.test("parent provisioning resolves the tenant child before creating auth and links before delivery", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const parentAt = source.indexOf("async function importParent(");
  const parent = source.slice(parentAt);
  const studentLookupAt = parent.indexOf('.from("students")');
  const authAt = parent.indexOf(".createUser({");
  const publicUserAt = parent.indexOf('.from("users").insert({');
  const guardianAt = parent.indexOf('.from("guardians")');
  const linkAt = parent.indexOf('.from("student_guardians")');
  const deliveryAt = parent.indexOf("await deliverAccountSetupOrRollback(");
  assert(studentLookupAt >= 0 && studentLookupAt < authAt);
  assert(authAt < publicUserAt);
  assert(publicUserAt < guardianAt);
  assert(guardianAt < linkAt);
  assert(linkAt < deliveryAt);
  assert(parent.includes("guardian: true"));
  assert(parent.includes("publicUser: true"));
});

Deno.test("validation requires linkable parent rows before execute", async () => {
  const source = await Deno.readTextFile(
    new URL("../bulk-import-validate/index.ts", import.meta.url),
  );
  assert(
    /parents:\s*\[[^\]]*"full_name"[^\]]*"email"[^\]]*"phone"[^\]]*"student_admission_number"/
      .test(
        source,
      ),
  );
});
