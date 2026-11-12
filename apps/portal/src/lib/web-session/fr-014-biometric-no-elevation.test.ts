/**
 * Feature 42 FR-014 (AC BP-BLUEPRINT-0381-R02-AC-001,
 * BP-BLUEPRINT-0419-FRESH006-AC-002): a local biometric result never creates
 * server elevation, and identity-opaque recovery never reveals whether an
 * account exists.
 *
 * - the step-up dialog offers only current password + TOTP, states the
 *   purpose and the 15-minute window, and reports elevation only after the
 *   NestJS `/elevate` ceremony answers 200 for the same purpose;
 * - a caller-supplied biometric flag is never forwarded;
 * - recovery start yields the same result for every address.
 */
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StepUpDialog } from "@/components/web-session/StepUpDialog";
import { elevateBffSession, type BffElevationInput } from "./bff-elevation";
import { CEREMONY_COPY, startRecovery } from "./bff-ceremonies-client";
import { clearCsrfProof, setCsrfProof } from "./csrf-proof";

const CSRF = "D".repeat(43);
const FACTOR = "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d";

function elevateFetch(status: number, purpose = "ROLE_GRANT") {
  return vi.fn(async (_url: string, _init: RequestInit) => ({
    status,
    json: async () => ({ purpose, expires_at: new Date(Date.now() + 900_000).toISOString() }),
  }) as Response);
}

function renderDialog(onElevated: (expiresAt: string) => void) {
  return render(
    createElement(StepUpDialog, {
      open: true,
      purpose: "ROLE_GRANT",
      factors: [{ ref: FACTOR, label: "Phone" }],
      onClose: () => undefined,
      onElevated,
    }),
  );
}

function fillAndSubmit(code = "123456") {
  fireEvent.change(document.querySelector("#step-up-password")!, { target: { value: "current-password" } });
  fireEvent.change(document.querySelector("#step-up-code")!, { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
}

describe("FR-014 local biometric success never creates elevation", () => {
  let credentialsGet: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    setCsrfProof(CSRF);
    credentialsGet = vi.fn(async () => ({ type: "public-key" }));
    Object.defineProperty(navigator, "credentials", { value: { get: credentialsGet }, configurable: true });
  });
  afterEach(() => {
    cleanup();
    clearCsrfProof();
    vi.unstubAllGlobals();
  });

  it("a biometric flag from the caller is never sent to the server", async () => {
    const fetchMock = elevateFetch(200);
    const input = { purpose: "ROLE_GRANT", password: "pw", factorRef: FACTOR, code: "123456", biometric: true };
    const outcome = await elevateBffSession(input as BffElevationInput, fetchMock);
    expect(outcome.kind).toBe("elevated");
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body)) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["code", "factor_ref", "password", "purpose"]);
  });

  it("a 200 for another purpose is not elevation", async () => {
    const outcome = await elevateBffSession(
      { purpose: "ROLE_GRANT", password: "pw", factorRef: FACTOR, code: "123456" },
      elevateFetch(200, "TENANT_LIFECYCLE"),
    );
    expect(outcome).toEqual({ kind: "denied" });
  });

  it("the dialog states the purpose and window and offers no biometric or fallback option", () => {
    renderDialog(() => undefined);
    expect(screen.getByText(CEREMONY_COPY.stepUp)).toBeTruthy();
    expect(CEREMONY_COPY.stepUp).toContain("15 minutes");
    expect(screen.getByText(/Change a person's role or access/)).toBeTruthy();
    const buttons = screen.getAllByRole("button").map((b) => b.textContent ?? "");
    for (const label of buttons) expect(label).not.toMatch(/biometric|fingerprint|face|passkey|sms|text me|email me/i);
    expect(credentialsGet).not.toHaveBeenCalled();
  });

  it("a denied ceremony never reports elevation, whatever the device says", async () => {
    vi.stubGlobal("fetch", elevateFetch(401));
    const onElevated = vi.fn();
    renderDialog(onElevated);
    fillAndSubmit();
    await screen.findByText("Your password or authenticator code could not be verified.");
    expect(onElevated).not.toHaveBeenCalled();
    expect(credentialsGet).not.toHaveBeenCalled();
    // The single-use code is cleared, never resubmitted.
    expect((document.querySelector("#step-up-code") as HTMLInputElement).value).toBe("");
  });

  it("throttled step-up is announced", async () => {
    vi.stubGlobal("fetch", elevateFetch(429));
    renderDialog(vi.fn());
    fillAndSubmit();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(CEREMONY_COPY.throttled);
  });

  it("only the server's 200 for the same purpose elevates", async () => {
    const fetchMock = elevateFetch(200);
    vi.stubGlobal("fetch", fetchMock);
    const onElevated = vi.fn();
    renderDialog(onElevated);
    fillAndSubmit();
    await waitFor(() => expect(onElevated).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/web-session/elevate");
    expect((fetchMock.mock.calls[0][1].headers as Record<string, string>)["x-bp-csrf"]).toBe(CSRF);
  });
});

describe("FR-014 identity-opaque recovery", () => {
  it("existing and unknown addresses produce the same result", async () => {
    const fetchMock = vi.fn(async () => ({ status: 202, json: async () => ({ message: CEREMONY_COPY.identityOpaque }) }) as Response);
    const known = await startRecovery("known@example.test", fetchMock);
    const unknown = await startRecovery("nobody@example.test", fetchMock);
    expect(known).toEqual(unknown);
    expect(known).toEqual({ ok: true, value: null });
  });
});
