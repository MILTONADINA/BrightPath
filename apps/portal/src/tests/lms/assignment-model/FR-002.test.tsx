/**
 * FR-002 (feature 65): publication binds an immutable policy version. The portal sends
 * the Idempotency-Key header AND the same body intent_id plus base_version, keeps scores
 * as decimal strings, and discriminates refusals by response code, never HTTP status.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn(), patch: vi.fn() } }));

import { publishLmsAssignment, requestLmsAssignmentExtension } from "@/lib/api/lmsAssignmentModel";
import { parseLmsModelError } from "@/lib/api/lmsAssignmentModel-errors";
import { missingPolicyInputs, policyBody } from "@/components/lms/assignment-model/policy-inputs";

const ID = "11111111-1111-4111-8111-111111111111";
const INTENT = "22222222-2222-4222-8222-222222222222";

describe("FR-002 publish binds an immutable policy version", () => {
  beforeEach(() => post.mockReset().mockResolvedValue({ data: { assignment: {}, policy: {} } }));

  it("sends Idempotency-Key equal to the body intent_id, with base_version", async () => {
    await publishLmsAssignment(ID, { intent_id: INTENT, base_version: 3, max_score: "20.5" });
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/lms/assignments/${ID}/publish`);
    expect(body).toMatchObject({ intent_id: INTENT, base_version: 3, max_score: "20.5" });
    expect(typeof (body as { max_score: unknown }).max_score).toBe("string");
    expect(config).toEqual({ headers: { "Idempotency-Key": INTENT } });
  });

  it("sends extensions with a reason and the base version, never editing the original", async () => {
    await requestLmsAssignmentExtension(ID, { intent_id: INTENT, base_version: 4, kind: "extension", reason: "Power cut", due_local: "2026-11-21T10:00" });
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/lms/assignments/${ID}/extensions`);
    expect(body).toMatchObject({ kind: "extension", reason: "Power cut", base_version: 4 });
    expect(config).toEqual({ headers: { "Idempotency-Key": INTENT } });
  });

  it("discriminates by code, not status", () => {
    const conflict = parseLmsModelError({ response: { status: 422, data: { error: { code: "ASSIGNMENT_VERSION_CONFLICT" } } } });
    expect(conflict.kind).toBe("version_conflict");
    const immutable = parseLmsModelError({ response: { status: 500, data: { error: { code: "ASSIGNMENT_PUBLISHED_IMMUTABLE" } } } });
    expect(immutable.kind).toBe("published_immutable");
  });

  it("renders the disabled operation and a missing capability as the same neutral denial", () => {
    const disabled = parseLmsModelError({ response: { status: 503, data: { code: "RELEASE_AUTHORITY_UNAVAILABLE" } } });
    const denied = parseLmsModelError({ response: { status: 403, data: { error: { code: "LMS_CAPABILITY_DENIED" } } } });
    const missing = parseLmsModelError({ response: { status: 404, data: { error: { code: "NOT_FOUND" } } } });
    expect([disabled.kind, denied.kind, missing.kind]).toEqual(["denied", "denied", "denied"]);
    expect(disabled.message).toBe(missing.message);
  });

  it("omits empty policy inputs from the body and keeps decimals as strings", () => {
    expect(policyBody({ max_score: "10", score_unit: "", due_local: undefined })).toEqual({ max_score: "10" });
    expect(missingPolicyInputs({ max_score: "0" })).toContain("Maximum score greater than zero");
  });
});
