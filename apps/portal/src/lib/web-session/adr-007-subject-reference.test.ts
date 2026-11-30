/**
 * ADR-007 §7 (TRUST-R4) in the portal: sign-in and refresh answer only an opaque
 * per-account subject reference and the CSRF value, so the portal
 *
 * - compares the subject reference where it compared the account id: a
 *   different reference seen by this tab (another tab signed in as someone
 *   else, or the owner rotated the key) ends this tab's session state exactly
 *   as a different user id did: purge as `principal-changed`, anonymous first;
 * - reads the principal, `mustChangePassword` and the MFA prompt from the
 *   stage-two status read (`auth.bff.web_session_status`), never from the
 *   sign-in or refresh answer.
 */
import { describe, expect, it, vi } from "vitest";
import { createBffSessionClient } from "./bff-session-client";
import { answerBodyOf, statusBodyOf, subjectRefOf } from "@/lib/web-session/bff-preprincipal-wire.fixture";

const A = "20000000-0000-4000-8000-00000000000a";
const B = "20000000-0000-4000-8000-00000000000b";
const CSRF = "k".repeat(43);
const teacher = (userId: string, extra: Record<string, unknown> = {}) => ({
  userId,
  tenantId: null,
  role: "teacher",
  mustChangePassword: false,
  ...extra,
});
const reply = (status: number, body: unknown = null) => ({ status, json: async () => body }) as Response;

/**
 * One cookie jar shared by every tab of the browser. `session` is whose server
 * session the cookie names and the reference the server derives for it.
 */
function sharedJar() {
  const jar = { userId: null as string | null, reference: "", flags: {} as Record<string, unknown> };
  const signInAs = (userId: string) => {
    jar.userId = userId;
    jar.reference = subjectRefOf(userId);
  };
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.split("/").pop();
    if (path === "login") {
      signInAs(String(init?.body ?? "").includes("b@school.test") ? B : A);
      return reply(200, { subjectReference: jar.reference, csrfToken: CSRF });
    }
    if (!jar.userId) return reply(401);
    if (path === "refresh") return reply(200, { subjectReference: jar.reference, csrfToken: CSRF });
    if (path === "status") {
      const body = statusBodyOf(teacher(jar.userId, jar.flags), CSRF);
      return reply(200, { ...body, principal: { ...body.principal, subjectReference: jar.reference } });
    }
    jar.userId = null;
    return reply(204);
  });
  return { jar, fetch, signInAs };
}

function tab(fetch: ReturnType<typeof sharedJar>["fetch"]) {
  const purge = vi.fn(async (_reason: string, _owner: string | null) => undefined);
  const observed: string[] = [];
  const client = createBffSessionClient({ fetch, purge, pendingLogout: { get: () => false, set: () => undefined } });
  client.subscribe(() => observed.push(client.getState().kind));
  return { client, purge, observed };
}

describe("ADR-007 §7 subject reference: the identity the portal compares", () => {
  it("another tab signing in as a different account: this tab's next status read ends its session state first", async () => {
    const { fetch, signInAs } = sharedJar();
    const here = tab(fetch);
    await here.client.login("a@school.test", "pw");
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: { userId: A } });
    signInAs(B); // the other tab's sign-in replaced the shared cookie
    here.observed.length = 0;
    await here.client.status();
    expect(here.purge).toHaveBeenCalledWith("principal-changed", A);
    // Nothing of A survives: anonymous before B is authenticated.
    expect(here.observed[0]).toBe("anonymous");
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: { userId: B } });
    expect(here.client.holderId()).toBe(B);
  });

  it("the same account under a different subject reference (an owner key rotation) ends the session state as a different user id did", async () => {
    const { jar, fetch } = sharedJar();
    const here = tab(fetch);
    await here.client.login("a@school.test", "pw");
    // ADR-007 §7: "every subject reference changes and each portal wipes its local data once".
    jar.reference = "Z".repeat(43);
    here.observed.length = 0;
    await here.client.status();
    expect(here.purge).toHaveBeenCalledTimes(1);
    expect(here.purge).toHaveBeenCalledWith("principal-changed", A);
    expect(here.observed[0]).toBe("anonymous");
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: { userId: A, subjectReference: "Z".repeat(43) } });
  });

  it("a refresh whose status read names a different subject reference purges before the new principal renders", async () => {
    const { fetch, signInAs } = sharedJar();
    const here = tab(fetch);
    await here.client.login("a@school.test", "pw");
    signInAs(B);
    await expect(here.client.refresh()).resolves.toBe("refreshed");
    expect(here.purge).toHaveBeenCalledWith("principal-changed", A);
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: { userId: B } });
  });

  it("the same subject reference keeps the session: no purge on status or refresh", async () => {
    const { fetch } = sharedJar();
    const here = tab(fetch);
    await here.client.login("a@school.test", "pw");
    await here.client.status();
    await expect(here.client.refresh()).resolves.toBe("refreshed");
    expect(here.purge).not.toHaveBeenCalled();
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: { userId: A, subjectReference: subjectRefOf(A) } });
  });
});

describe("ADR-007 §7: the flags come from the status read, never from the sign-in or refresh answer", () => {
  it.each([
    ["mustChangePassword", { mustChangePassword: true }],
    ["mfaRequired (the sign-in MFA step)", { assurance: "aal1", mfaRequired: true }],
  ])("%s set by the status read reaches the session state after sign-in and after refresh", async (_name, flags) => {
    const { jar, fetch } = sharedJar();
    jar.flags = flags;
    const here = tab(fetch);
    const login = await here.client.login("a@school.test", "pw");
    expect(login).toMatchObject({ ok: true, principal: flags });
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: flags });
    await here.client.refresh();
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: flags });
    // Each sign-in and refresh answer was followed by the status read that carried the flags.
    expect(fetch.mock.calls.map(([url]) => url.split("/").pop())).toEqual(["login", "status", "refresh", "status"]);
  });

  it("a flag smuggled into the sign-in answer is not read: only the status read decides", async () => {
    const statusRead = statusBodyOf(teacher(A), CSRF);
    const fetch = vi.fn(async (url: string) =>
      url.endsWith("/status")
        ? reply(200, statusRead)
        : reply(200, { ...answerBodyOf({ userId: A }, CSRF), mustChangePassword: true, mfaRequired: true, role: "admin" }),
    );
    const here = tab(fetch);
    const login = await here.client.login("a@school.test", "pw");
    expect(login).toMatchObject({ ok: true, principal: { mustChangePassword: false, role: "teacher" } });
    expect(here.client.getState()).toMatchObject({ kind: "authenticated", principal: statusRead.principal });
    expect(fetch.mock.calls.map(([url]) => url.split("/").pop())).toEqual(["login", "status"]);
  });
});
