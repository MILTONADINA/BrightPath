import { describe, expect, it, vi } from "vitest";

const responseUse = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: {
    interceptors: { response: { use: responseUse } },
  },
}));

import {
  FORCE_PASSWORD_CHANGE_EVENT,
  isForcedPasswordChangeError,
} from "@/lib/auth/password-change-response-guard";

describe("password-change-response-guard", () => {
  it("recognizes the canonical backend error envelope", () => {
    expect(
      isForcedPasswordChangeError({
        response: { data: { error: { code: "FORCE_PASSWORD_CHANGE" } } },
      }),
    ).toBe(true);
  });

  it("retains compatibility with direct and wrapped guard codes", () => {
    expect(
      isForcedPasswordChangeError({
        response: { data: { code: "FORCE_PASSWORD_CHANGE" } },
      }),
    ).toBe(true);
    expect(
      isForcedPasswordChangeError({
        response: { data: { data: { code: "FORCE_PASSWORD_CHANGE" } } },
      }),
    ).toBe(true);
    expect(
      isForcedPasswordChangeError({
        response: { data: { error: { code: "MFA_REQUIRED" } } },
      }),
    ).toBe(false);
  });

  it("emits a global event and preserves the rejected response contract", async () => {
    const listener = vi.fn();
    window.addEventListener(FORCE_PASSWORD_CHANGE_EVENT, listener);
    // Wait for the module-level installPasswordChangeResponseGuard() to
    // register its interceptor (vitest module loading is not guaranteed
    // synchronous relative to this test body).
    await vi.waitFor(() => {
      expect(responseUse.mock.calls.length).toBeGreaterThanOrEqual(1);
    }, { timeout: 2000 });
    const onRejected = responseUse.mock.calls[0][1] as (
      error: unknown,
    ) => Promise<never>;
    const error = {
      response: { data: { error: { code: "FORCE_PASSWORD_CHANGE" } } },
    };

    await expect(onRejected(error)).rejects.toBe(error);

    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(FORCE_PASSWORD_CHANGE_EVENT, listener);
  });
});
