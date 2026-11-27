import { describe, it, expect } from "vitest";
import {
  failureSummaryText,
  firstInvalidField,
  parseTypedFailure,
} from "@/lib/api/validationFailure";

/** Feature 53 US-53.2: typed failures render by code, never by server message. */
function axiosError(status: number, error: Record<string, unknown>) {
  return { response: { status, data: { success: false, data: null, error } } };
}

describe("US-53.2 portal typed-failure mapper", () => {
  it("US-53.2 maps field paths and codes to safe field errors", () => {
    const failure = parseTypedFailure(
      axiosError(400, {
        code: "VALIDATION.FIELD_INVALID",
        message: "max_concurrent_sessions must not be greater than 10 (you sent 9999)",
        request_id: "req-123",
        details: {
          fields: [
            { path: "max_concurrent_sessions", code: "VALIDATION.FIELD_INVALID", constraint: "max" },
            { path: "tenant_id", code: "VALIDATION.FIELD.AUTHORITY_REJECTED", constraint: "whitelistValidation" },
          ],
        },
      }),
    );
    expect(failure.kind).toBe("validation");
    expect(failure.fieldErrors).toEqual({
      max_concurrent_sessions: "Enter a value in the allowed format and range.",
      tenant_id: "This field cannot be set here.",
    });
    const rendered = JSON.stringify(failure) + failureSummaryText(failure);
    expect(rendered).not.toContain("9999");
    expect(rendered).not.toContain("must not be greater");
    expect(failureSummaryText(failure)).toContain("req-123");
  });

  it("US-53.2 drops unsafe field paths and a hostile request id", () => {
    const failure = parseTypedFailure(
      axiosError(400, {
        code: "VALIDATION.FIELD.UNKNOWN",
        request_id: "<script>alert(1)</script>",
        details: { fields: [{ path: "__proto__<x>", code: "VALIDATION.FIELD.UNKNOWN" }] },
      }),
    );
    expect(failure.fieldErrors).toEqual({});
    expect(failure.requestId).toBeNull();
  });

  it("US-53.2 keeps unauthenticated, denied, conflict, rate limit and unavailable distinct", () => {
    const kinds = [
      [401, "UNAUTHORIZED"],
      [403, "FORBIDDEN"],
      [409, "CONFLICT"],
      [429, "TOO_MANY_REQUESTS"],
      [503, "SERVICE_UNAVAILABLE"],
    ].map(([status, code]) => parseTypedFailure(axiosError(status as number, { code })).kind);
    expect(kinds).toEqual(["unauthenticated", "denied", "conflict", "rate_limited", "unavailable"]);
    expect(new Set(kinds.map((kind) => failureSummaryText({ kind, code: null, requestId: null, fieldErrors: {} }))).size).toBe(5);
  });

  it("US-53.2 a network failure with no response is the offline state", () => {
    expect(parseTypedFailure({ code: "ERR_NETWORK" }).kind).toBe("offline");
    expect(parseTypedFailure(new Error("boom")).kind).toBe("unknown");
  });

  it("US-53.2 finds the first invalid field in visual order", () => {
    const failure = parseTypedFailure(
      axiosError(400, {
        code: "VALIDATION.FIELD_INVALID",
        details: { fields: [{ path: "b", code: "VALIDATION.FIELD_INVALID" }, { path: "a", code: "VALIDATION.FIELD_REQUIRED" }] },
      }),
    );
    expect(firstInvalidField(failure, ["a", "b"])).toBe("a");
  });
});
