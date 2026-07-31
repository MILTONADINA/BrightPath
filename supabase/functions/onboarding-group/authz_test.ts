import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { authorizeGroupOnboarding } from "./authz.ts";

Deno.test("group owners and organization admins may continue onboarding", () => {
  assertEquals(authorizeGroupOnboarding([{ role: "owner" }]), true);
  assertEquals(authorizeGroupOnboarding([{ role: "org_admin" }]), true);
  assertEquals(authorizeGroupOnboarding([{ role: "school_owner" }]), true);
});

Deno.test("ordinary tenant roles cannot acquire service-role organization writes", () => {
  assertEquals(authorizeGroupOnboarding([{ role: "teacher" }]), false);
  assertEquals(authorizeGroupOnboarding([{ role: "admin" }]), false);
  assertEquals(authorizeGroupOnboarding([]), false);
});
