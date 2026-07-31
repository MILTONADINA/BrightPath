import { describe, expect, it } from "vitest";
import { staffInvitationSuccessDescription } from "@/components/staff/invitation-delivery-copy";

describe("staffInvitationSuccessDescription", () => {
  it("describes the single identity-service invitation without exposing credentials", () => {
    const description = staffInvitationSuccessDescription("Jane Doe");
    expect(description).toContain("secure account-setup invitation");
    expect(description).not.toMatch(/password|credential/i);
  });
});
