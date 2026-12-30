/**
 * Feature 42 US-42.6 (AC BP-SESSION-REFRESH-AC-001, BP-BLUEPRINT-0123-R01-AC-001,
 * BP-BLUEPRINT-0126-R01-AC-001), browser side: refresh is single-flight, a
 * terminal fence or an ambiguous refresh ends in a generic "sign in again"
 * state, and a possibly consumed refresh is never retried through any path.
 */
import { describe, expect, it, vi } from "vitest";
import { createBffSessionClient } from "./bff-session-client";
import { createBffTransportHooks } from "./bff-transport";
import { BFF_COPY } from "./bff-session-types";
import { noticeForState } from "./SessionNotice.helpers";
import { answerBodyOf, isStatusUrl, statusBodyOf } from "@/lib/web-session/bff-preprincipal-wire.fixture";

const A = "20000000-0000-4000-8000-00000000000a";
const principal = { userId: A, tenantId: null, role: "teacher", mustChangePassword: false };
/** The live handle's CSRF value: an ADR-007 §7 answer sets it, the status read repeats it. */
let live = "a";
const body = (csrf: string) => {
  live = csrf;
  return answerBodyOf(principal, csrf.repeat(43));
};
const respond = (status: number, json: unknown = null) => ({ status, json: async () => json }) as Response;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

async function signedIn(refresh: (url: string) => Promise<Response>) {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith("/login")) return respond(200, body("a"));
    // ADR-007 §7: sign-in and refresh are followed by the stage-two status read.
    if (isStatusUrl(url)) return respond(200, statusBodyOf(principal, live.repeat(43)));
    return refresh(url);
  });
  const purge = vi.fn(async () => undefined);
  const client = createBffSessionClient({ fetch, purge, pendingLogout: { get: () => false, set: () => undefined } });
  await client.login("a@school.test", "pw");
  const refreshCalls = () => fetch.mock.calls.filter(([url]) => url.endsWith("/refresh")).length;
  return { client, fetch, purge, refreshCalls };
}

describe("US-42.6 refresh produces one current chain or explicit reauthentication", () => {
  it("concurrent refresh callers share one request (never two refreshes for one handle)", async () => {
    const gate = deferred<Response>();
    const { client, refreshCalls } = await signedIn(() => gate.promise);
    const first = client.refresh();
    const second = client.refresh();
    const hooks = createBffTransportHooks(client);
    const third = hooks.recoverFromUnauthorized();
    expect(second).toBe(first);
    gate.resolve(respond(200, body("b")));
    await expect(first).resolves.toBe("refreshed");
    await expect(third).resolves.toBe(true);
    expect(refreshCalls()).toBe(1);
  });

  it.each([401, 403, 409])("terminal %i fences to a generic sign-in-again state and is never retried", async (status) => {
    const { client, purge, refreshCalls } = await signedIn(async () => respond(status));
    await expect(client.refresh()).resolves.toBe("reauth_required");
    expect(client.getState()).toEqual({ kind: "reauth_required" });
    expect(noticeForState(client.getState())).toBe("reauth");
    expect(BFF_COPY.reauth).toBe("Your session has ended. Please sign in again.");
    expect(purge).toHaveBeenCalledWith("reauth", A);
    // A later caller gets the fenced answer without touching the network.
    await expect(client.refresh()).resolves.toBe("reauth_required");
    expect(refreshCalls()).toBe(1);
  });

  it("a lost refresh response is ambiguous: fence, no retry of the possibly consumed token", async () => {
    const { client, refreshCalls } = await signedIn(async () => {
      throw new TypeError("network changed");
    });
    await expect(client.refresh()).resolves.toBe("reauth_required");
    await expect(client.refresh()).resolves.toBe("reauth_required");
    expect(refreshCalls()).toBe(1);
    expect(client.getState()).toEqual({ kind: "reauth_required" });
  });

  it.each([500, 502])("an indeterminate %i also fences (no automatic retry through another path)", async (status) => {
    const { client, refreshCalls } = await signedIn(async () => respond(status));
    await expect(client.refresh()).resolves.toBe("reauth_required");
    expect(refreshCalls()).toBe(1);
  });

  it("a malformed 200 refresh body is treated as a fence, not a session", async () => {
    const { client } = await signedIn(async () => respond(200, { csrfToken: "x" }));
    await expect(client.refresh()).resolves.toBe("reauth_required");
    expect(client.getState().kind).toBe("reauth_required");
  });

  it("a throttled refresh keeps the current session and does not fence", async () => {
    const { client, purge } = await signedIn(async () => respond(429));
    await expect(client.refresh()).resolves.toBe("throttled");
    expect(client.getState().kind).toBe("authenticated");
    expect(purge).not.toHaveBeenCalled();
  });

  it("a refreshed session rotates the CSRF proof used by the next unsafe request", async () => {
    const { client, fetch } = await signedIn(async (url) =>
      url.endsWith("/refresh") ? respond(200, body("c")) : respond(204),
    );
    await client.refresh();
    await client.logout();
    const logout = fetch.mock.calls.find(([url]) => url.endsWith("/logout"))!;
    expect(new Headers((logout[1] as RequestInit).headers).get("x-bp-csrf")).toBe("c".repeat(43));
  });

  it("logout waits for an in-flight refresh, then revokes the live handle once", async () => {
    const gate = deferred<Response>();
    const { client, fetch } = await signedIn((url) => (url.endsWith("/refresh") ? gate.promise : Promise.resolve(respond(204))));
    const refreshing = client.refresh();
    const ending = client.logout();
    await Promise.resolve();
    expect(fetch.mock.calls.some(([url]) => url.endsWith("/logout"))).toBe(false);
    gate.resolve(respond(200, body("d")));
    await refreshing;
    await expect(ending).resolves.toBe("revoked");
    const order = fetch.mock.calls.map(([url]) => url.split("/").pop());
    expect(order.indexOf("refresh")).toBeLessThan(order.indexOf("logout"));
    expect(order.filter((p) => p === "logout")).toHaveLength(1);
    expect(client.getState()).toEqual({ kind: "anonymous" });
  });
});
