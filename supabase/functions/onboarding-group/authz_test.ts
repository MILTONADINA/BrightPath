import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { authorizeGroupOnboarding } from "./authz.ts";

Deno.test("group owners and organization admins may continue onboarding", () => {
  assertEquals(
    authorizeGroupOnboarding([{ role: "owner", organization_id: null }], null),
    true,
  );
  assertEquals(
    authorizeGroupOnboarding(
      [{ role: "org_admin", organization_id: "group-a" }],
      "group-a",
    ),
    true,
  );
  assertEquals(
    authorizeGroupOnboarding(
      [{ role: "school_owner", organization_id: null }],
      "group-a",
    ),
    true,
  );
});

Deno.test("ordinary tenant roles cannot acquire service-role organization writes", () => {
  assertEquals(
    authorizeGroupOnboarding(
      [{ role: "teacher", organization_id: null }],
      "group-a",
    ),
    false,
  );
  assertEquals(
    authorizeGroupOnboarding(
      [{ role: "admin", organization_id: null }],
      "group-a",
    ),
    false,
  );
  assertEquals(authorizeGroupOnboarding([], "group-a"), false);
});

Deno.test("organization scope cannot be borrowed from another role row", () => {
  assertEquals(
    authorizeGroupOnboarding(
      [
        { role: "org_admin", organization_id: "group-a" },
        { role: "teacher", organization_id: "group-b" },
      ],
      "group-b",
    ),
    false,
  );
});

Deno.test("creating a group requires tenant-wide authority", () => {
  assertEquals(
    authorizeGroupOnboarding(
      [{ role: "org_admin", organization_id: "group-a" }],
      null,
    ),
    false,
  );
});
