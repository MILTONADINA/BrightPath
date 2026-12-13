import { describe, expect, it } from "vitest";
import { staffInvitationSuccessDescription } from "@/components/staff/invitation-delivery-copy";

describe("staffInvitationSuccessDescription", () => {
  it("describes the in-app invitation link without exposing credentials", () => {
    const description = staffInvitationSuccessDescription("Jane Doe");
    expect(description).toContain("secure account-setup invitation");
    expect(description).toContain("not sent by email");
    expect(description).not.toMatch(/password|credential/i);
  });
});
