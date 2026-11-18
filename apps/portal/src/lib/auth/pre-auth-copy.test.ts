/**
 * Feature 25 row FR-008 (BP-ERROR-CONTRACT-001; Edge Case "Validation error on
 * pre-auth screens") - pre-authentication copy never reveals whether an
 * account exists, and never shows raw provider wording.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";
import {
  EMAIL_ONLY_SIGN_IN,
  INVALID_EMAIL_COPY,
  LOGIN_FAILURE_COPY,
  NETWORK_COPY,
  RATE_LIMITED_COPY,
  RESET_CONFIRMATION_COPY,
  isValidEmailFormat,
  loginFailureCopy,
  passwordResetOutcome,
  type PreAuthCopy,
} from "./pre-auth-copy";

/** Shapes the transitional Supabase browser client resolves or throws. */
function providerError(message: string, status: number, name = "AuthApiError") {
  return Object.assign(new Error(message), { name, status });
}

const userNotFound = providerError("User not found", 400);
const emailNotConfirmed = providerError("Email not confirmed", 400);
const wrongPassword = providerError("Invalid login credentials", 400);

const RAW_PROVIDER_TEXT = [
  "User not found",
  "Email not confirmed",
  "Invalid login credentials",
];

function rendered(copy: PreAuthCopy): string {
  return `${copy.title} ${copy.description}`;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FR-008 pre-auth sign-in copy", () => {
  it("FR-008: unknown-account and wrong-password produce identical copy", () => {
    expect(loginFailureCopy(userNotFound)).toEqual(loginFailureCopy(wrongPassword));
    expect(loginFailureCopy(emailNotConfirmed)).toEqual(loginFailureCopy(wrongPassword));
    expect(loginFailureCopy(wrongPassword)).toEqual(LOGIN_FAILURE_COPY);
    expect(LOGIN_FAILURE_COPY.description).toBe(GENERIC_LOGIN_FAILURE);
  });

  it("FR-008: a result.error string carrying provider wording is replaced", () => {
    for (const raw of RAW_PROVIDER_TEXT) {
      const copy = loginFailureCopy(raw);
      expect(copy).toEqual(LOGIN_FAILURE_COPY);
      for (const text of RAW_PROVIDER_TEXT) expect(rendered(copy)).not.toContain(text);
    }
    expect(loginFailureCopy(undefined)).toEqual(LOGIN_FAILURE_COPY);
  });

  it("FR-008: raw 'User not found' / 'Email not confirmed' text never appears", () => {
    for (const failure of [userNotFound, emailNotConfirmed, wrongPassword]) {
      const text = rendered(loginFailureCopy(failure));
      for (const raw of RAW_PROVIDER_TEXT) expect(text).not.toContain(raw);
    }
  });

  it("FR-008: the local email-only validation is format-based and passes through", () => {
    expect(loginFailureCopy(EMAIL_ONLY_SIGN_IN).description).toBe(EMAIL_ONLY_SIGN_IN);
  });

  it("FR-008: network and throttling are non-disclosing and keep entered text", () => {
    expect(loginFailureCopy(new TypeError("Failed to fetch"))).toEqual(NETWORK_COPY);
    expect(loginFailureCopy(providerError("x", 0, "AuthRetryableFetchError"))).toEqual(NETWORK_COPY);
    expect(loginFailureCopy(providerError("Request rate limit reached", 429))).toEqual(RATE_LIMITED_COPY);
    expect(NETWORK_COPY.description).toContain("kept");
    expect(RATE_LIMITED_COPY.description).toContain("kept");
  });
});

describe("FR-008 pre-auth password reset copy", () => {
  it("FR-008: accepted, unknown-account and unconfirmed-account resets look identical", () => {
    const accepted = passwordResetOutcome(null);
    expect(accepted).toEqual({ copy: RESET_CONFIRMATION_COPY, confirmed: true });
    expect(passwordResetOutcome(userNotFound)).toEqual(accepted);
    expect(passwordResetOutcome(emailNotConfirmed)).toEqual(accepted);
    expect(passwordResetOutcome(providerError("Unable to validate email address", 422))).toEqual(accepted);
    expect(RESET_CONFIRMATION_COPY.description).toMatch(/if an account exists/i);
  });

  it("FR-008: raw provider reset wording never appears", () => {
    for (const failure of [userNotFound, emailNotConfirmed]) {
      const text = rendered(passwordResetOutcome(failure).copy);
      for (const raw of RAW_PROVIDER_TEXT) expect(text).not.toContain(raw);
    }
  });

  it("FR-008: network and rate-limit failures keep the form and the address", () => {
    expect(passwordResetOutcome(new TypeError("Failed to fetch"))).toEqual({
      copy: NETWORK_COPY,
      confirmed: false,
    });
    expect(passwordResetOutcome(providerError("Email rate limit exceeded", 429))).toEqual({
      copy: RATE_LIMITED_COPY,
      confirmed: false,
    });
    vi.stubGlobal("navigator", { onLine: false });
    expect(passwordResetOutcome(userNotFound).confirmed).toBe(false);
  });

  it("FR-008: local email-format validation is the only pre-request rejection", () => {
    expect(isValidEmailFormat("teacher@school.org")).toBe(true);
    expect(isValidEmailFormat(" teacher@school.org")).toBe(false);
    expect(isValidEmailFormat("teacher")).toBe(false);
    expect(isValidEmailFormat("teacher@school")).toBe(false);
    expect(INVALID_EMAIL_COPY.description).not.toMatch(/account/i);
  });
});
