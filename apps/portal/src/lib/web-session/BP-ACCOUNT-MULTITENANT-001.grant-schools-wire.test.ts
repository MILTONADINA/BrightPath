/**
 * BP-ACCOUNT-MULTITENANT-001 / ADR-006: GET /auth/roles `grant_schools` is
 * carried through the session roles read and the BFF principal data into the
 * auth context. A payload without it answers an empty list.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { readRolesPayload, resetSessionRoles } from "@/lib/auth/session-roles";
import { loadPrincipalData } from "./bff-principal-data";
import type { FetchLike } from "./bff-session-http";

const VERSION = `v1:${"a".repeat(64)}`;
const SCHOOL_1 = "1a000000-0000-4000-8000-00000000001a";

function fetcherFor(rolesBody: unknown): FetchLike {
  return async (input) => {
    const body = String(input).endsWith("/auth/roles")
      ? rolesBody
      : { data: { id: "u1", tenant_id: "t1", school_id: null, organization_id: null } };
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
}

describe("BP-ACCOUNT-MULTITENANT-001 / ADR-006 grant_schools wire", () => {
  beforeEach(() => resetSessionRoles());

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 readRolesPayload keeps grant_schools, distinct", () => {
    expect(
      readRolesPayload({
        data: { roles: ["teacher"], authorityVersion: VERSION, grant_schools: [SCHOOL_1, SCHOOL_1, 7] },
      }),
    ).toEqual({ roles: ["teacher"], authorityVersion: VERSION, grantSchools: [SCHOOL_1] });
    expect(readRolesPayload({ data: { roles: [], authorityVersion: VERSION } }).grantSchools).toEqual([]);
    expect(readRolesPayload(["admin"]).grantSchools).toEqual([]);
  });

  it("BP-ACCOUNT-MULTITENANT-001 / ADR-006 loadPrincipalData carries grant_schools to the provider", async () => {
    const result = await loadPrincipalData(
      "u1",
      fetcherFor({ data: { roles: ["school_administrator"], authorityVersion: VERSION, grant_schools: [SCHOOL_1] } }),
    );
    expect(result).toMatchObject({ kind: "ok", grantSchools: [SCHOOL_1] });
  });
});
