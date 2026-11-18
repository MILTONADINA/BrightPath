/**
 * Feature 42 FR-001 (AC BP-BLUEPRINT-0112-AC-001): portal recovery and setup
 * are mediated only by the NestJS ceremonies
 *   POST /api/v1/auth/web-session/recovery/start
 *   POST /api/v1/auth/web-session/recovery/complete
 *   POST /api/v1/auth/web-session/setup/complete
 * with the same-origin cookie transport, the 12-character policy and the
 * "Ask your administrator for a new invitation" copy for an expired/used link.
 */
import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CEREMONY_COPY,
  completeLinkCeremony,
  readLinkToken,
  startRecovery,
} from "./bff-ceremonies-client";
import { requestPasswordRecovery } from "@/lib/auth/password-recovery-request";
import SetupAccount from "@/pages/SetupAccount";
import ResetPassword from "@/pages/ResetPassword";

vi.mock("@/lib/auth/supabase-client", () => ({ supabase: {} }));

const TOKEN = "A".repeat(43);
const STRONG = "Correct-Horse-9-Battery";
const INTENT = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

type Call = { url: string; init: RequestInit };

function fetchReturning(...responses: Array<{ status: number; body?: unknown } | "network">) {
  const calls: Call[] = [];
  const queue = [...responses];
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = queue.length > 1 ? queue.shift()! : queue[0];
    if (next === "network") throw new TypeError("network");
    return { status: next.status, json: async () => next.body ?? {} } as Response;
  });
  return { fn, calls };
}

function bodyOf(call: Call): Record<string, unknown> {
  return JSON.parse(String(call.init.body)) as Record<string, unknown>;
}

function headersOf(call: Call): Record<string, string> {
  return call.init.headers as Record<string, string>;
}

describe("FR-001 recovery and setup run through the NestJS ceremonies", () => {
  beforeEach(() => vi.stubEnv("VITE_PORTAL_SESSION_MODE", "bff"));
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.location.hash = "";
    window.history.replaceState(null, "", "/");
  });

  it("recovery/start is a same-origin cookie request with only the email", async () => {
    const { fn, calls } = fetchReturning({ status: 202, body: { message: CEREMONY_COPY.identityOpaque } });
    const result = await startRecovery("  someone@example.test ", fn);
    expect(result).toEqual({ ok: true, value: null });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("/api/v1/auth/web-session/recovery/start");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.credentials).toBe("same-origin");
    expect(calls[0].init.redirect).toBe("error");
    expect(headersOf(calls[0]).Authorization).toBeUndefined();
    expect(bodyOf(calls[0])).toEqual({ email: "someone@example.test" });
  });

  it("the sign-in page recovery request uses the BFF in BFF mode", async () => {
    const { fn, calls } = fetchReturning({ status: 202 });
    vi.stubGlobal("fetch", fn);
    expect(await requestPasswordRecovery("someone@example.test")).toEqual({ ok: true });
    expect(calls[0].url).toBe("/api/v1/auth/web-session/recovery/start");
  });

  it.each([
    [429, CEREMONY_COPY.throttled],
    [503, CEREMONY_COPY.degraded],
    [404, CEREMONY_COPY.disabled],
  ])("recovery start status %s is shown as its state", async (status, copy) => {
    vi.stubGlobal("fetch", fetchReturning({ status }).fn);
    expect(await requestPasswordRecovery("someone@example.test")).toEqual({ ok: false, message: copy });
  });

  it("an invalid address makes no request", async () => {
    const { fn } = fetchReturning({ status: 202 });
    vi.stubGlobal("fetch", fn);
    const result = await requestPasswordRecovery("not-an-email");
    expect(result.ok).toBe(false);
    expect(fn).not.toHaveBeenCalled();
  });

  it.each([
    ["recovery", "/api/v1/auth/web-session/recovery/complete"],
    ["setup", "/api/v1/auth/web-session/setup/complete"],
  ] as const)("%s completion posts token, new_password and intent_id only", async (kind, url) => {
    const { fn, calls } = fetchReturning({ status: 200, body: { message: CEREMONY_COPY.linkCompleted } });
    const result = await completeLinkCeremony(kind, TOKEN, STRONG, fn, INTENT);
    expect(result.ok).toBe(true);
    expect(calls[0].url).toBe(url);
    expect(Object.keys(bodyOf(calls[0])).sort()).toEqual(["intent_id", "new_password", "token"]);
    expect(bodyOf(calls[0]).intent_id).toBe(INTENT);
  });

  it("enforces the 12-character minimum before any request", async () => {
    const { fn } = fetchReturning({ status: 200 });
    const result = await completeLinkCeremony("recovery", TOKEN, "Short-1a!", fn, INTENT);
    expect(result).toEqual({ ok: false, failure: "password_policy" });
    expect(fn).not.toHaveBeenCalled();
  });

  it("an expired or used link answers with the administrator copy", async () => {
    const { fn } = fetchReturning({
      status: 400,
      body: { error: { code: "AUTH.CEREMONY.LINK_INVALID", message: "x" } },
    });
    const result = await completeLinkCeremony("setup", TOKEN, STRONG, fn, INTENT);
    expect(result).toEqual({ ok: false, failure: "link_invalid" });
    expect(CEREMONY_COPY.linkInvalid).toContain("Ask your administrator for a new invitation");
  });

  it("a lost completion response is retried once with the same intent", async () => {
    const { fn, calls } = fetchReturning("network", { status: 200 });
    const result = await completeLinkCeremony("recovery", TOKEN, STRONG, fn, INTENT);
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(bodyOf(calls[0]).intent_id).toBe(bodyOf(calls[1]).intent_id);
  });

  it("reads the token only from a well-formed fragment", () => {
    expect(readLinkToken(`#token=${TOKEN}`)).toBe(TOKEN);
    expect(readLinkToken("#token=short")).toBeNull();
    expect(readLinkToken("")).toBeNull();
  });

  it("the setup page removes the token from the address bar and shows the expired-link copy", async () => {
    const replaceState = vi.spyOn(window.history, "replaceState");
    window.location.hash = `#token=${TOKEN}`;
    const { fn, calls } = fetchReturning({ status: 400, body: { code: "AUTH.CEREMONY.LINK_INVALID" } });
    vi.stubGlobal("fetch", fn);
    const { container } = render(createElement(MemoryRouter, null, createElement(SetupAccount)));
    await waitFor(() => expect(container.querySelector("#setup-new-password")).not.toBeNull());
    // jsdom keeps location.hash after replaceState; the page must still ask history to drop the token.
    expect(replaceState.mock.calls.some((call) => !String(call[2] ?? "").includes("token"))).toBe(true);
    fireEvent.change(container.querySelector("#setup-new-password")!, { target: { value: STRONG } });
    fireEvent.change(container.querySelector("#setup-confirm-password")!, { target: { value: STRONG } });
    fireEvent.click(screen.getByRole("button", { name: "Set password" }));
    await screen.findByText(CEREMONY_COPY.linkInvalid);
    expect(calls[0].url).toBe("/api/v1/auth/web-session/setup/complete");
    expect(bodyOf(calls[0]).token).toBe(TOKEN);
  });

  it("the reset page without a token shows no password form and calls nothing", async () => {
    // Current ResetPassword copy: a missing token toasts and renders nothing
    // (it does not use the ceremony link-invalid alert).
    const { fn } = fetchReturning({ status: 200 });
    vi.stubGlobal("fetch", fn);
    render(createElement(MemoryRouter, null, createElement(ResetPassword)));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Reset Password" })).toBeNull());
    expect(fn).not.toHaveBeenCalled();
  });
});
