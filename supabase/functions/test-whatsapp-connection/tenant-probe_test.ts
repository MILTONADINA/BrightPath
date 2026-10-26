import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  canProbeTenantWhatsApp,
  selectWhatsAppProbeCredentials,
} from "./tenant-probe.ts";

/** Source with comments removed, so a comment cannot satisfy a check. */
async function codeOf(relative: string): Promise<string> {
  const source = await Deno.readTextFile(new URL(relative, import.meta.url));
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

const codeOfHandler = () => codeOf("./index.ts");
// The tenant-wide admin read lives in the shared gate all submitted-credential
// handlers use (INV-SEC-043).
const codeOfTenantGate = () =>
  codeOf("../_shared/connection-test-tenant-admin.ts");

Deno.test("INV-SEC-043: R97-43: tenant admins probe the credentials submitted by the dialog", () => {
  assert(canProbeTenantWhatsApp([{ role: "admin" }]));
  assert(canProbeTenantWhatsApp([{ role: "principal" }]));
  assertEquals(
    selectWhatsAppProbeCredentials(
      {
        access_token: "tenant-token",
        phone_number_id: "1234567890",
      },
      { accessToken: "platform-token", phoneNumberId: "platform-phone" },
    ),
    {
      kind: "submitted",
      accessToken: "tenant-token",
      phoneNumberId: "1234567890",
    },
  );
});

Deno.test("INV-SEC-044: a non-numeric phone_number_id is invalid, never submitted", () => {
  for (const phone of ["..", ".", "1/2", "12a", "1 2", "%2e%2e", ""]) {
    assertEquals(
      selectWhatsAppProbeCredentials(
        { access_token: "t", phone_number_id: phone },
        { accessToken: "platform-token", phoneNumberId: "999" },
      ),
      { kind: "invalid" },
    );
  }
});

Deno.test("INV-SEC-043: R97-43: non-administrators cannot use the tenant credential probe", () => {
  for (const role of ["teacher", "student", "parent", "finance", null]) {
    assertEquals(canProbeTenantWhatsApp([{ role }]), false);
  }
});

Deno.test("INV-SEC-043: R97-43: partial submitted credentials fail instead of falling back to platform secrets", () => {
  assertEquals(
    selectWhatsAppProbeCredentials(
      { access_token: "tenant-token" },
      { accessToken: "platform-token", phoneNumberId: "platform-phone" },
    ),
    { kind: "invalid" },
  );
});

Deno.test("INV-SEC-043: R97-43: the handler wires tenant-scoped authorization before probing submitted credentials", async () => {
  const source = await codeOfHandler();
  const body = source.indexOf("await req.json()");
  const tenantRole = source.lastIndexOf("maySubmitProbeCredentials(auth)");
  const probe = source.indexOf("credentials.accessToken");

  assert(body >= 0, "the connection test must parse the dialog body");
  assert(
    tenantRole > body,
    "the submitted-credential path must enforce the tenant admin role gate",
  );
  assert(
    probe > tenantRole,
    "the provider probe must use the credentials selected after authorization",
  );
  const gate = await codeOfTenantGate();
  assert(
    gate.includes('.eq("tenant_id", auth.tenantId)'),
    "the service-role user_roles lookup must be explicitly tenant scoped",
  );
});

Deno.test("INV-SEC-039: the tenant probe role lookup counts only tenant-wide (organization-less) rows", async () => {
  const source = await codeOfTenantGate();
  assert(
    /\.eq\("tenant_id", auth\.tenantId\)\s*\.is\("organization_id", null\)/
      .test(
        source,
      ),
    "a school-scoped admin/principal row must not authorise the tenant probe",
  );
  assert(
    !source.includes('"school_id"') &&
      !(await codeOfHandler()).includes('"school_id"'),
    "user_roles has no school_id column since migration 20260504000001",
  );
});
