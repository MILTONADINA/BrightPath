import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Feature 42 FR-012 (independent verification, docs/evidence/portal-session-hardening-verification-20261128.md):
 * the bound on BFF session requests (bounded-fetch.ts) is not only the session client's. The recovery, MFA and
 * provider-adapter session calls each reach the BFF through their own fetch; a hung answer must end as the lost
 * response (status 0, `offline`/`unavailable`) within `getConfig().api.timeout`, with the request aborted.
 */
const TIMEOUT_MS = vi.hoisted(() => 50);
vi.mock("@/lib/config", () => ({ getConfig: () => ({ api: { timeout: TIMEOUT_MS } }) }));

const signals: Array<AbortSignal | null | undefined> = [];
const hung = vi.fn((_url: string, init?: RequestInit) => {
  signals.push(init?.signal);
  return new Promise<Response>(() => undefined);
});

beforeEach(() => {
  signals.length = 0;
  hung.mockClear();
  vi.stubGlobal("fetch", hung);
});
afterEach(() => vi.unstubAllGlobals());

const lastAborted = () => signals[signals.length - 1]?.aborted === true;

describe("ceremony and adapter session requests are bounded by the API timeout", () => {
  it("recovery start: a hung answer ends offline and the request is aborted", async () => {
    const { startRecovery } = await import("./bff-ceremonies-client");
    await expect(startRecovery("teacher@school.test")).resolves.toEqual({ ok: false, failure: "offline" });
    expect(lastAborted()).toBe(true);
  });

  it("MFA verify: a hung answer ends offline (never retried) and the request is aborted", async () => {
    const { setCsrfProof } = await import("./csrf-proof");
    setCsrfProof("p".repeat(43));
    const { verifyMfaFactor } = await import("./bff-ceremonies-client");
    const factor = "40000000-0000-4000-8000-000000000001";
    await expect(verifyMfaFactor(factor, "123456")).resolves.toEqual({ ok: false, failure: "offline" });
    expect(hung).toHaveBeenCalledTimes(1);
    expect(lastAborted()).toBe(true);
  });

  it("the web-session recovery request: a hung answer is the generic unavailable failure", async () => {
    const { requestRecovery } = await import("@/lib/api/auth/web-session");
    await expect(requestRecovery("teacher@school.test")).rejects.toMatchObject({ status: 0 });
    expect(lastAborted()).toBe(true);
  });

  it("the provider-adapter session status: a hung answer is unavailable, not a session", async () => {
    const { createBffWebSessionClient } = await import("@/lib/bff/web-session/client");
    await expect(createBffWebSessionClient().status()).rejects.toMatchObject({ kind: "unavailable" });
    expect(lastAborted()).toBe(true);
  });
});
