import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: authMocks,
  },
}));

import {
  signUpInvitedUser,
} from "@/pages/acceptInvitationHelpers";
import { USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE } from "@/lib/invitations/invitationEmail";

describe("signUpInvitedUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMocks.signUp.mockResolvedValue({
      data: { user: { id: "auth-user-1" } },
      error: null,
    });
  });

  it("does not send a null invitation email to Supabase Auth", async () => {
    const result = await signUpInvitedUser(
      {
        email: null,
        display_name: "No Email Teacher",
        username: "no_email_teacher",
      },
      "StrongPassword123!",
    );

    expect(result).toEqual({
      userId: null,
      error: USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
    });
    expect(authMocks.signUp).not.toHaveBeenCalled();
  });

  it("signs up an email-backed invitation", async () => {
    const result = await signUpInvitedUser(
      {
        email: "teacher@example.com",
        display_name: "Email Teacher",
        username: "email_teacher",
      },
      "StrongPassword123!",
    );

    expect(result).toEqual({ userId: "auth-user-1", error: null });
    expect(authMocks.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "teacher@example.com",
        password: "StrongPassword123!",
      }),
    );
  });
});
