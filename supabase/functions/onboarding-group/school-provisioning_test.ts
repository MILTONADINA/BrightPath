import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  deriveSchoolProvisioningId,
  evaluateGroupProvisioning,
} from "./school-provisioning.ts";

Deno.test("school provisioning id is stable across a normalized retry", async () => {
  const first = await deriveSchoolProvisioningId(
    "tenant-a",
    "group-a",
    {
      name: "  Lake View  School ",
      countryCode: " KE ",
      region: " Nairobi  County ",
      institutionLevel: "Secondary",
    },
  );
  const retry = await deriveSchoolProvisioningId(
    "tenant-a",
    "group-a",
    {
      name: "lake view school",
      countryCode: "ke",
      region: "nairobi county",
      institutionLevel: "secondary",
    },
  );
  assertEquals(first, retry);
  assert(
    /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      .test(first),
  );
});

Deno.test("school provisioning id remains tenant and parent scoped", async () => {
  const school = {
    name: "School",
    countryCode: "KE",
    region: "Nairobi",
    institutionLevel: "Primary",
  };
  const base = await deriveSchoolProvisioningId(
    "tenant-a",
    "group-a",
    school,
  );
  assertNotEquals(
    base,
    await deriveSchoolProvisioningId("tenant-b", "group-a", school),
  );
  assertNotEquals(
    base,
    await deriveSchoolProvisioningId("tenant-a", "group-b", school),
  );
});

Deno.test("same-name schools in different locations remain distinct", async () => {
  const first = await deriveSchoolProvisioningId("tenant-a", "group-a", {
    name: "BrightPath Academy",
    countryCode: "KE",
    region: "Nairobi",
    institutionLevel: "Primary",
  });
  const second = await deriveSchoolProvisioningId("tenant-a", "group-a", {
    name: "BrightPath Academy",
    countryCode: "KE",
    region: "Kisumu",
    institutionLevel: "Primary",
  });
  assertNotEquals(first, second);
});

Deno.test("empty, omitted, and failed school results cannot complete onboarding", () => {
  assertEquals(
    evaluateGroupProvisioning({ requestedSchoolCount: 1, results: [] }),
    { complete: false, success: false },
  );
  assertEquals(
    evaluateGroupProvisioning({
      requestedSchoolCount: 1,
      results: [{
        school_name: "School",
        invitation_created: false,
        principal_invited: false,
        error: "insert failed",
      }],
    }),
    { complete: false, success: false },
  );
});

Deno.test("delivery failure does not erase durable state or complete onboarding", () => {
  const outcome = evaluateGroupProvisioning({
    requestedSchoolCount: 1,
    results: [{
      school_name: "School",
      school_id: "school-1",
      invitation_created: true,
      principal_invited: false,
      error: "delivery failed",
    }],
  });
  assertEquals(outcome, { complete: false, success: false });
});

Deno.test("only one complete result per requested school completes onboarding", () => {
  const result = {
    school_name: "School",
    school_id: "school-1",
    invitation_created: true,
    principal_invited: true,
  };
  assertEquals(
    evaluateGroupProvisioning({ requestedSchoolCount: 1, results: [result] }),
    { complete: true, success: true },
  );
  assertEquals(
    evaluateGroupProvisioning({
      requestedSchoolCount: 1,
      results: [result, result],
    }),
    { complete: false, success: false },
  );
});
