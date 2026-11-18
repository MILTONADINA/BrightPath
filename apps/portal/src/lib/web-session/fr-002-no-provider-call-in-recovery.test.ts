/**
 * Feature 42 FR-002 (AC BP-BLUEPRINT-0112-AC-001): recovery request, recovery
 * completion and setup completion make no browser provider-Auth call outside
 * the non-production legacy mode.
 *
 * - BFF mode: the only network traffic is the same-origin NestJS ceremony;
 * - auth-unavailable (`off`) mode: no request at all and the explicit
 *   unavailable copy (deny by default);
 * - no recovery/setup source file reads or writes a token in browser storage.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ComponentType } from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authAccess: string[] = vi.hoisted(() => []);

vi.mock("@/lib/auth/supabase-client", () => ({
  supabase: new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "auth") authAccess.push("auth");
        return new Proxy(() => undefined, {
          get(_t, inner) {
            authAccess.push(`${String(prop)}.${String(inner)}`);
            return () => {
              throw new Error("provider call outside legacy mode");
            };
          },
        });
      },
    },
  ),
}));

import { requestPasswordRecovery, isPasswordRecoveryAvailable } from "@/lib/auth/password-recovery-request";
import ResetPassword from "@/pages/ResetPassword";
import SetupAccount from "@/pages/SetupAccount";
import { BFF_COPY } from "./bff-session-types";
import { CEREMONY_COPY } from "./bff-ceremonies-client";

const TOKEN = "Z".repeat(43);

function okFetch(status = 202) {
  return vi.fn(async (_url: string, _init: RequestInit) => ({ status, json: async () => ({}) }) as Response);
}

const renderPage = (page: ComponentType) => render(createElement(MemoryRouter, null, createElement(page)));

describe("FR-002 recovery makes no provider call in BFF mode", () => {
  let fetchMock: ReturnType<typeof okFetch>;
  beforeEach(() => {
    authAccess.length = 0;
    vi.stubEnv("VITE_PORTAL_SESSION_MODE", "bff");
    fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.location.hash = "";
    window.history.replaceState(null, "", "/");
  });

  it("the recovery request reaches only the NestJS ceremony", async () => {
    expect(isPasswordRecoveryAvailable()).toBe(true);
    expect(await requestPasswordRecovery("someone@example.test")).toEqual({ ok: true });
    expect(authAccess).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/web-session/recovery/start");
  });

  it("the reset and setup pages render without touching provider Auth", async () => {
    window.location.hash = `#token=${TOKEN}`;
    renderPage(ResetPassword);
    await screen.findByRole("button", { name: "Reset Password" });
    cleanup();
    window.location.hash = `#token=${TOKEN}`;
    renderPage(SetupAccount);
    await screen.findByRole("button", { name: "Set password" });
    expect(authAccess).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("FR-002 recovery is denied without a request in auth-unavailable mode", () => {
  let fetchMock: ReturnType<typeof okFetch>;
  beforeEach(() => {
    authAccess.length = 0;
    vi.stubEnv("VITE_PORTAL_SESSION_MODE", "off");
    fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("the request refuses with the unavailable copy", async () => {
    expect(isPasswordRecoveryAvailable()).toBe(false);
    expect(await requestPasswordRecovery("someone@example.test")).toEqual({
      ok: false,
      message: BFF_COPY.recoveryUnavailable,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(authAccess).toEqual([]);
  });

  it("the reset and setup pages show the unavailable state", async () => {
    // SetupAccount denies every non-BFF mode with the unavailable copy.
    // ResetPassword has no mode gate; with no token it renders nothing and
    // does not call the network or provider Auth.
    window.location.hash = "";
    renderPage(ResetPassword);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Reset Password" })).toBeNull());
    cleanup();
    renderPage(SetupAccount);
    await screen.findByText(BFF_COPY.recoveryUnavailable);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(authAccess).toEqual([]);
  });
});

describe("FR-002 recovery sources keep no provider path outside legacy", () => {
  const SRC = resolve(__dirname, "../..");
  const read = (p: string) => readFileSync(resolve(SRC, p), "utf8");

  it("the BFF recovery and setup sources never import provider Auth or browser storage", () => {
    for (const file of [
      "lib/web-session/bff-ceremonies-client.ts",
      "components/web-session/LinkCompletionForm.tsx",
      "components/web-session/RecoveryRequestCard.tsx",
      "pages/SetupAccount.tsx",
    ]) {
      const source = read(file);
      expect(source).not.toMatch(/supabase/i);
      expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
    }
  });

  it("the provider recovery call sits only behind the legacy branch", () => {
    const source = read("lib/auth/password-recovery-request.ts");
    const legacyGuard = source.indexOf('if (mode !== "legacy")');
    const providerCall = source.indexOf("resetPasswordForEmail");
    expect(legacyGuard).toBeGreaterThan(-1);
    expect(providerCall).toBeGreaterThan(legacyGuard);
    expect(CEREMONY_COPY.identityOpaque).toBe("If this address can sign in, we sent a link.");
  });
});
