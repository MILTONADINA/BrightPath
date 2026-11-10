/**
 * ADR-005 / FIRST_SCHOOL_PORTAL_V1 invitation acceptance under the BFF. The
 * browser must not create or sign in a provider identity; the invitee's cookie
 * session supplies the principal and the backend acceptance ceremony
 * (POST /onboarding/invitation/accept, present in backend/openapi.json) does the
 * rest. Mutation proof: removing the BFF branch in signUpInvitedUser or
 * signInInvitedUser makes the "no provider call" assertions fail.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMocks, bffMocks, backendMocks } = vi.hoisted(() => ({
  authMocks: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    getSession: vi.fn(),
  },
  bffMocks: { bffStatus: vi.fn() },
  backendMocks: { post: vi.fn() },
}));

vi.mock("@/lib/auth/supabase-client", () => ({ supabase: { auth: authMocks } }));
vi.mock("@/lib/auth/bff-web-session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/bff-web-session")>()),
  bffStatus: bffMocks.bffStatus,
}));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: backendMocks.post } }));

import { signInInvitedUser, signUpInvitedUser } from "@/pages/acceptInvitationHelpers";
import { setupService } from "@/lib/api/setup";

const invitation = {
  email: "teacher@school.test",
  display_name: "Tendai Moyo",
  username: "tmoyo",
};

function noProviderCall(): void {
  expect(authMocks.signUp).not.toHaveBeenCalled();
  expect(authMocks.signInWithPassword).not.toHaveBeenCalled();
  expect(authMocks.getSession).not.toHaveBeenCalled();
}

describe("signUpInvitedUser under the BFF session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    authMocks.signUp.mockResolvedValue({ data: { user: { id: "auth-user-1" } }, error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("adopts the invitee's BFF principal and makes no provider call", async () => {
    bffMocks.bffStatus.mockResolvedValue({
      userId: "user-7",
      tenantId: null,
      role: "authenticated",
      mustChangePassword: false,
    });

    const result = await signUpInvitedUser(invitation, "Correct-Horse-9!battery");

    expect(result).toEqual({ userId: "user-7", error: null });
    expect(bffMocks.bffStatus).toHaveBeenCalledTimes(1);
    noProviderCall();
  });

  it("refuses with the sign-in message when the browser holds no BFF session", async () => {
    bffMocks.bffStatus.mockResolvedValue(null);

    const result = await signUpInvitedUser(invitation, "Correct-Horse-9!battery");

    expect(result.userId).toBeNull();
    expect(result.error).toMatch(/Sign in to your BrightPath account/);
    noProviderCall();
  });

  it("refuses without a provider call when the BFF status check fails", async () => {
    bffMocks.bffStatus.mockRejectedValue(new Error("network down"));

    const result = await signUpInvitedUser(invitation, "Correct-Horse-9!battery");

    expect(result.userId).toBeNull();
    expect(result.error).toMatch(/Sign in to your BrightPath account/);
    noProviderCall();
  });
});

describe("signInInvitedUser under the BFF session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("resolves on the BFF session adopted at acceptance, with no provider sign-in", async () => {
    await expect(signInInvitedUser(invitation.email, "Correct-Horse-9!battery")).resolves.toBeUndefined();
    noProviderCall();
  });
});

describe("invitation acceptance ceremony under the BFF session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("posts the token to the backend acceptance ceremony through backendApi", async () => {
    backendMocks.post.mockResolvedValue({ data: {} });

    await setupService.acceptInvitation("tok-123");

    expect(backendMocks.post).toHaveBeenCalledWith("/onboarding/invitation/accept", {
      invitationToken: "tok-123",
    });
    noProviderCall();
  });
});
