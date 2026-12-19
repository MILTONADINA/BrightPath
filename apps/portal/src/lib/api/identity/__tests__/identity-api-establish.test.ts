/**
 * P3 step 6 / US-21.8: POST /relationships through the backend client only,
 * with the intent id as both body `intent_id` and `Idempotency-Key`.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const backend = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: backend }));

import { acceptIdentityInvitation, establishLearnerRelationship, IdentityApiError } from "../identity-api";
import { isInvitationAlreadyAccepted } from "../identity-error-map";
import type { IdentityRelationshipEstablishBody } from "../identity-api-types";

const body: IdentityRelationshipEstablishBody = {
  intent_id: "11111111-1111-4111-8111-111111111111",
  learner_id: "22222222-2222-4222-8222-222222222222",
  party_type: "guardian",
  party_id: "33333333-3333-4333-8333-333333333333",
  purpose: "payer",
  effective_from: "2026-11-23T00:00:00.000Z",
  proof_ref: "proof.doc-1",
};

beforeEach(() => {
  backend.post.mockReset();
});

describe("establishLearnerRelationship", () => {
  it("posts the body to /relationships with the intent id as Idempotency-Key", async () => {
    const created = { id: "44444444-4444-4444-8444-444444444444", version: 1 };
    backend.post.mockResolvedValueOnce({ data: created });
    await expect(establishLearnerRelationship(body)).resolves.toBe(created);
    expect(backend.post).toHaveBeenCalledTimes(1);
    const [url, sent, config] = backend.post.mock.calls[0];
    expect(url).toBe("/relationships");
    expect(sent).toEqual(body);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(typeof config.headers["X-Request-Id"]).toBe("string");
  });

  it("wraps a transport failure with the request id it sent", async () => {
    backend.post.mockRejectedValueOnce({ response: { status: 403 } });
    const error = await establishLearnerRelationship(body).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(IdentityApiError);
    const sentId = backend.post.mock.calls[0][2].headers["X-Request-Id"];
    expect((error as IdentityApiError).requestId).toBe(sentId);
  });
});

describe("invitation acceptance wire outcome", () => {
  it.each([
    ["IDENTITY.INVITATION.ALREADY_ACCEPTED", true],
    ["IDENTITY.INVITATION.REFUSED", false],
    ["UNAUTHORIZED", false],
  ])("preserves exact request fields and only recognizes %s as already accepted: %s", async (code, expected) => {
    backend.post.mockRejectedValueOnce({ response: { status: 409, data: { error: { code, details: null } } } });
    const invitation = { token: "a".repeat(64), intent_id: "idem-0001" };
    const error = await acceptIdentityInvitation(invitation).catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(IdentityApiError);
    expect(backend.post).toHaveBeenCalledTimes(1);
    expect(backend.post).toHaveBeenCalledWith("/identity/invitations/accept", invitation, {
      headers: { "Idempotency-Key": "idem-0001", "X-Request-Id": expect.any(String) },
    });
    expect(isInvitationAlreadyAccepted(error)).toBe(expected);
  });
});
