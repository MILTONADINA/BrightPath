/**
 * BP-INVITATION-ISSUE-001 / BP-INVITATION-REVOKE-001 (feature 21 US-21.2,
 * FR-020, FR-025). Proves: the access picker offers exactly the closed
 * school-administrator delegation as `ceiling:<role>` refs the backend reads
 * (roleFromCeilingRef), never the administrator role itself; and issue and
 * revoke both run through the ROLE_GRANT step-up broker, the purpose the
 * backend maps these routes to, so the step-up dialog opens instead of a bare
 * refusal.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
const broker = vi.hoisted(() => ({
  withStepUp: vi.fn((_purpose: string, run: () => Promise<unknown>) => run()),
}));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: http }));
vi.mock("@/lib/web-session/step-up-broker", () => broker);

import { INVITE_CEILING_OPTIONS } from "../invite-ceiling-options";
import { issueIdentityInvitation, revokeIdentityInvitation } from "@/lib/api/identity/identity-api";

const ISSUED = { id: "44444444-4444-4444-8444-444444444444", state: "pending", expires_at: "2027-01-04T00:00:00Z", version: 1 };

describe("BP-INVITATION-ISSUE-001 invite staff access and step-up", () => {
  beforeEach(() => vi.clearAllMocks());

  it("BP-INVITATION-ISSUE-001 offers exactly the roles a school administrator may grant, as ceiling:<role> refs", () => {
    expect(INVITE_CEILING_OPTIONS.map((option) => option.value)).toEqual([
      "ceiling:teacher",
      "ceiling:finance_preparer",
      "ceiling:finance_approver",
    ]);
    expect(INVITE_CEILING_OPTIONS.map((option) => option.label)).toEqual([
      "Teacher",
      "Finance preparer",
      "Finance approver",
    ]);
    // A school administrator is granted by the platform operator only (ROLE_GRANTORS).
    expect(INVITE_CEILING_OPTIONS.some((option) => option.value.includes("administrator"))).toBe(false);
  });

  it("BP-INVITATION-ISSUE-001 sends the issue through the ROLE_GRANT step-up with the intent as Idempotency-Key", async () => {
    http.post.mockResolvedValueOnce({ data: ISSUED });
    const body = {
      intent_id: "55555555-5555-4555-8555-555555555555",
      organization_id: "66666666-6666-4666-8666-666666666666",
      contact_email: "new.teacher@example.com",
      capability_ceiling_ref: "ceiling:teacher",
    };
    await expect(issueIdentityInvitation(body)).resolves.toEqual(ISSUED);
    expect(broker.withStepUp).toHaveBeenCalledTimes(1);
    expect(broker.withStepUp.mock.calls[0][0]).toBe("ROLE_GRANT");
    const [path, sent, config] = http.post.mock.calls[0];
    expect(path).toBe("/identity/invitations");
    expect(sent).toEqual(body);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("BP-INVITATION-REVOKE-001 sends the revoke of that invitation, with its version, through the ROLE_GRANT step-up", async () => {
    http.post.mockResolvedValueOnce({ data: { ...ISSUED, state: "revoked", version: 2 } });
    const body = { intent_id: "77777777-7777-4777-8777-777777777777", expected_version: 1 };
    await expect(revokeIdentityInvitation(ISSUED.id, body)).resolves.toMatchObject({ state: "revoked" });
    expect(broker.withStepUp.mock.calls[0][0]).toBe("ROLE_GRANT");
    const [path, sent] = http.post.mock.calls[0];
    expect(path).toBe(`/identity/invitations/${ISSUED.id}/revoke`);
    expect(sent).toEqual(body);
  });
});
