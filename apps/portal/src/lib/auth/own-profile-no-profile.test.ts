/**
 * features/feature-21, "Own profile read (effect-free)", OP-4: only the named
 * "no profile" answer means this person has no profile. A release refusal or
 * any other failure is never read that way.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchUserProfile } from "@/lib/api/auth/core";
import { readOwnProfile, resetUserDataReads } from "@/lib/auth/user-data-reads";
import { resetSessionRoles } from "@/lib/auth/session-roles";
import { loadPrincipalData } from "@/lib/web-session/bff-principal-data";
import type { FetchLike } from "@/lib/web-session/bff-session-http";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get, post: vi.fn() } }));

const VERSION = `v1:${"a".repeat(64)}`;
const envelope = (code: string) => ({ success: false, error: { code } });
const refusal = (status: number, code: string) =>
  Object.assign(new Error(code), { response: { status, data: envelope(code) } });

const NO_PROFILE = ["NOT_FOUND", "RESOURCE.NOT_FOUND"];
const REFUSALS: Array<[number, string]> = [
  [404, "RELEASE.OPERATION.DISABLED"],
  [403, "OPERATION.NOT_PERMITTED"],
  [503, "RELEASE_AUTHORITY_UNAVAILABLE"],
];

beforeEach(() => {
  get.mockReset();
  resetUserDataReads();
  resetSessionRoles();
});

describe.each([
  ["readOwnProfile", () => readOwnProfile({ subject: "u1" })],
  ["fetchUserProfile", () => fetchUserProfile("u1")],
])("%s", (_name, read) => {
  it.each(NO_PROFILE)("answers null for a 404 %s", async (code) => {
    get.mockRejectedValue(refusal(404, code));
    await expect(read()).resolves.toBeNull();
  });

  it.each(REFUSALS)("propagates a %i %s", async (status, code) => {
    get.mockRejectedValue(refusal(status, code));
    await expect(read()).rejects.toThrow(code);
  });
});

/** The BFF provider reads both over the cookie transport. */
function bff(status: number, body: string): FetchLike {
  return async (input) =>
    String(input).endsWith("/auth/roles")
      ? Response.json({ data: { roles: ["teacher"], authorityVersion: VERSION } })
      : new Response(body, { status, headers: { "content-type": "application/json" } });
}

describe("loadPrincipalData", () => {
  it.each(NO_PROFILE)("reports no profile for a 404 %s", async (code) => {
    const answer = await loadPrincipalData("u1", bff(404, JSON.stringify(envelope(code))));
    expect(answer).toMatchObject({ kind: "ok", profile: null });
  });

  it.each([
    ["a release refusal", JSON.stringify(envelope("RELEASE.OPERATION.DISABLED"))],
    ["a page that is not this API", "<html>Not found</html>"],
  ])("is unavailable, never no profile, for a 404 from %s", async (_name, body) => {
    const answer = await loadPrincipalData("u1", bff(404, body));
    expect(answer).toEqual({ kind: "unavailable" });
  });
});
