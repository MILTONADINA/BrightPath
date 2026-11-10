import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("@/lib/auth/supabase-client", () => ({
  supabase: {
    auth: authMocks,
  },
}));

import {
  signInInvitedUser,
  signUpInvitedUser,
} from "@/pages/acceptInvitationHelpers";
import { USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE } from "@/lib/invitations/invitationEmail";

describe("signUpInvitedUser", () => {
  // BP-TENANT-PROVISION-001 / ADR-005: these cases pin the legacy provider path, kept only when the BFF is disabled.
  beforeEach(() => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    vi.clearAllMocks();
    authMocks.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });
    authMocks.signUp.mockResolvedValue({
      data: { user: { id: "auth-user-1" } },
      error: null,
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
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

  it("resumes a matching authenticated identity without signing up again", async () => {
    authMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: "existing-auth-user",
            email: "teacher@example.com",
          },
        },
      },
      error: null,
    });

    const result = await signUpInvitedUser(
      {
        email: "teacher@example.com",
        display_name: "Email Teacher",
        username: "email_teacher",
      },
      "StrongPassword123!",
    );

    expect(result).toEqual({ userId: "existing-auth-user", error: null });
    expect(authMocks.signUp).not.toHaveBeenCalled();
    expect(authMocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("fails closed when the browser session belongs to another email", async () => {
    authMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: "different-user",
            email: "other@example.com",
          },
        },
      },
      error: null,
    });

    const result = await signUpInvitedUser(
      {
        email: "teacher@example.com",
        display_name: "Email Teacher",
        username: "email_teacher",
      },
      "StrongPassword123!",
    );

    expect(result).toEqual({
      userId: null,
      error: "You are signed in with a different email. Sign out before accepting this invitation.",
    });
    expect(authMocks.signUp).not.toHaveBeenCalled();
  });

  it("signs back in to resume when signup reports an existing identity", async () => {
    authMocks.signUp.mockResolvedValue({
      data: { user: null },
      error: { message: "User already registered" },
    });
    authMocks.signInWithPassword.mockResolvedValue({
      data: {
        user: { id: "resumed-user", email: "teacher@example.com" },
      },
      error: null,
    });

    const result = await signUpInvitedUser(
      {
        email: "teacher@example.com",
        display_name: "Email Teacher",
        username: "email_teacher",
      },
      "StrongPassword123!",
    );

    expect(result).toEqual({ userId: "resumed-user", error: null });
    expect(authMocks.signInWithPassword).toHaveBeenCalledWith({
      email: "teacher@example.com",
      password: "StrongPassword123!",
    });
  });
});

describe("signInInvitedUser", () => {
  // BP-TENANT-PROVISION-001 / ADR-005: legacy provider sign-in, kept only when the BFF is disabled.
  beforeEach(() => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    vi.clearAllMocks();
    authMocks.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("maps a resolved provider diagnostic to the stable credential failure", async () => {
    const authError = new Error("User not found");
    authMocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: authError,
    });

    await expect(
      signInInvitedUser("teacher@example.com", "StrongPassword123!"),
    ).rejects.toThrow("Invalid email or password");
  });

  it("maps a thrown provider diagnostic to the stable credential failure", async () => {
    authMocks.signInWithPassword.mockRejectedValue(
      new Error("account disabled: internal diagnostic"),
    );

    await expect(
      signInInvitedUser("teacher@example.com", "StrongPassword123!"),
    ).rejects.toThrow("Invalid email or password");
  });

  it("resolves after a successful sign in", async () => {
    authMocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: "auth-user-1" } },
      error: null,
    });

    await expect(
      signInInvitedUser("teacher@example.com", "StrongPassword123!"),
    ).resolves.toBeUndefined();
  });

  it("does not sign in twice when the matching session is already active", async () => {
    authMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: { id: "auth-user-1", email: "teacher@example.com" },
        },
      },
      error: null,
    });

    await expect(
      signInInvitedUser("teacher@example.com", "StrongPassword123!"),
    ).resolves.toBeUndefined();
    expect(authMocks.signInWithPassword).not.toHaveBeenCalled();
  });
});
