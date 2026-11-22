/**
 * OWNER-INVITE-001 Option A / feature 05 US-05.3: the invitation setup step is
 * the same BFF ceremony route with the invitation's own token. These tests pin
 * the wire contract: same-origin cookie transport, no bearer, the typed address
 * in the body, one retry for a lost response under the SAME intent, and the one
 * generic link-invalid classification.
 */
import { describe, expect, it, vi } from "vitest";
import {
  completeInvitationSetup,
  isInvitationSetupFragment,
} from "./invitation-setup-client";

const TOKEN = "a".repeat(64);
const EMAIL = "invitee@school.example";
const STRONG = "Correct-Horse-9-Battery";
const INTENT = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

type Call = { url: string; init: RequestInit };

function fetchReturning(
  ...responses: Array<{ status: number; body?: unknown } | "network">
) {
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

describe("invitation setup through the BFF ceremony", () => {
  it("posts token, typed address, new password and intent to setup/complete", async () => {
    const { fn, calls } = fetchReturning({ status: 200, body: { message: "ok" } });
    const result = await completeInvitationSetup(`  ${TOKEN}  `.trim(), ` ${EMAIL} `, STRONG, fn, INTENT);
    expect(result).toEqual({ ok: true, value: null });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("/api/v1/auth/web-session/setup/complete");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.credentials).toBe("include");
    expect(calls[0].init.redirect).toBe("error");
    expect(headersOf(calls[0]).Authorization).toBeUndefined();
    expect(bodyOf(calls[0])).toEqual({
      token: TOKEN,
      contact_email: EMAIL,
      new_password: STRONG,
      intent_id: INTENT,
    });
  });

  it("refuses a token that is not an invitation token before any request", async () => {
    const { fn } = fetchReturning({ status: 200 });
    expect(await completeInvitationSetup("A".repeat(43), EMAIL, STRONG, fn, INTENT)).toEqual({
      ok: false,
      failure: "link_invalid",
    });
    const { fn: other } = fetchReturning({ status: 200 });
    expect(await completeInvitationSetup(TOKEN, "not-an-email", STRONG, other, INTENT)).toEqual({
      ok: false,
      failure: "rejected",
    });
    expect(fn).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
  });

  it("mirrors the password policy before sending anything", async () => {
    const { fn } = fetchReturning({ status: 200 });
    expect(await completeInvitationSetup(TOKEN, EMAIL, "short", fn, INTENT)).toEqual({
      ok: false,
      failure: "password_policy",
    });
    expect(fn).not.toHaveBeenCalled();
  });

  it("retries a lost response once with the same intent", async () => {
    const { fn, calls } = fetchReturning("network", { status: 200, body: { message: "ok" } });
    expect(await completeInvitationSetup(TOKEN, EMAIL, STRONG, fn, INTENT)).toEqual({
      ok: true,
      value: null,
    });
    expect(calls).toHaveLength(2);
    expect(bodyOf(calls[1]).intent_id).toBe(INTENT);
  });

  it.each([
    [400, "link_invalid"],
    [429, "throttled"],
    [503, "degraded"],
  ] as const)("classifies status %s as %s", async (status, failure) => {
    const { fn } = fetchReturning({ status });
    expect(await completeInvitationSetup(TOKEN, EMAIL, STRONG, fn, INTENT)).toEqual({
      ok: false,
      failure,
    });
  });

  it("reads the setup marker from the link fragment only", () => {
    expect(isInvitationSetupFragment(`#t=${TOKEN}&purpose=setup`)).toBe(true);
    expect(isInvitationSetupFragment(`#t=${TOKEN}`)).toBe(false);
    expect(isInvitationSetupFragment("")).toBe(false);
  });
});
