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
import {
  canProvisionRoleInOrganization,
} from "../_shared/scoped-provisioning-authz.ts";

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

Deno.test("parent provisioning denies a child outside the caller role's organization", () => {
  const organizationA = "11111111-1111-4111-8111-111111111111";
  const organizationB = "22222222-2222-4222-8222-222222222222";
  const scopedAdmin = [{ role: "admin", organization_id: organizationA }];

  assertEquals(
    canProvisionRoleInOrganization(scopedAdmin, "parent", organizationA).ok,
    true,
  );
  assertEquals(
    canProvisionRoleInOrganization(scopedAdmin, "parent", organizationB).ok,
    false,
  );
  assertEquals(
    canProvisionRoleInOrganization(
      [{ role: "admin", organization_id: null }],
      "parent",
      organizationB,
    ).ok,
    true,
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
  assert(
    parent.includes('.select("id, organization_id")'),
    "the child lookup must retrieve its organization scope",
  );
  const organizationGateAt = parent.indexOf(
    "canProvisionRoleInOrganization(",
  );
  assert(
    organizationGateAt > studentLookupAt && organizationGateAt < authAt,
    "child organization authorization must happen before Auth user creation",
  );

  const profileInsertAt = parent.indexOf('.from("profiles").insert({');
  const roleInsertAt = parent.indexOf('.from("user_roles").insert({');
  assert(
    parent.slice(profileInsertAt, profileInsertAt + 350).includes(
      "organization_id: student.organization_id",
    ),
    "the parent profile must carry the child's authorized organization",
  );
  assert(
    parent.slice(roleInsertAt, roleInsertAt + 300).includes(
      "organization_id: student.organization_id",
    ),
    "the parent role must not become tenant-wide",
  );
});

Deno.test("bulk import checks caller SELECT errors and disabled profile status", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    source.includes('.select("tenant_id, status")') &&
      source.includes("if (profileError)"),
    "a profile SELECT outage must be checked separately from missing data",
  );
  assert(
    source.includes("isDisabledProfileStatus(profile?.status)"),
    "suspended/archived import callers must be rejected",
  );
  assert(
    source.includes('.select("role, organization_id")') &&
      source.includes("if (callerRolesError)"),
    "the organization-aware role SELECT must check its resolved error",
  );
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
