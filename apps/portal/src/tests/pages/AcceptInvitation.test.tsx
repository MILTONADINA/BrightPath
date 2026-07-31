import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE } from "@/lib/invitations/invitationEmail";

const setupMocks = vi.hoisted(() => ({
  useInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
}));

const invitationAuthMocks = vi.hoisted(() => ({
  signUpInvitedUser: vi.fn(),
  signInInvitedUser: vi.fn(),
}));

vi.mock("@/pages/acceptInvitationHelpers", async () => {
  const actual = await vi.importActual<
    typeof import("@/pages/acceptInvitationHelpers")
  >("@/pages/acceptInvitationHelpers");
  return {
    ...actual,
    signUpInvitedUser: invitationAuthMocks.signUpInvitedUser,
    signInInvitedUser: invitationAuthMocks.signInInvitedUser,
  };
});

vi.mock("@/lib/production-logger", () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useSearchParams: () => [
      new URLSearchParams("token=invitation-token"),
      vi.fn(),
    ],
  };
});

vi.mock("@/hooks/useSetup", () => ({
  useInvitation: (...args: unknown[]) => setupMocks.useInvitation(...args),
  useAcceptInvitation: () => ({ mutateAsync: setupMocks.acceptInvitation }),
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children }: React.PropsWithChildren) => (
    <div data-testid="card">{children}</div>
  ),
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardDescription: ({ children }: React.PropsWithChildren) => (
    <div>{children}</div>
  ),
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock("@/components/ui/input", () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input {...props} />
  ),
}));

vi.mock("@/components/ui/label", () => ({
  Label: ({
    children,
    ...props
  }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
    <label {...props}>{children}</label>
  ),
}));

vi.mock("@/components/ui/alert", () => ({
  Alert: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  AlertDescription: ({ children }: React.PropsWithChildren) => (
    <div>{children}</div>
  ),
}));

import AcceptInvitation from "@/pages/AcceptInvitation";

const invitation = {
  id: "invitation-1",
  tenant_id: "tenant-1",
  invited_by: "admin-1",
  username: "test_teacher",
  display_name: "Test Teacher",
  email: "teacher@example.com" as string | null,
  phone: null,
  role: "teacher",
  department_id: null,
  class_id: null,
  status: "pending",
  invitation_token: "invitation-token",
  expires_at: "2099-01-01T00:00:00.000Z",
  accepted_at: null,
  created_at: "2026-07-28T00:00:00.000Z",
  tenant_note: null,
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AcceptInvitation />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AcceptInvitation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invitationAuthMocks.signUpInvitedUser.mockResolvedValue({
      userId: "auth-user-1",
      error: null,
    });
    invitationAuthMocks.signInInvitedUser.mockResolvedValue(undefined);
    setupMocks.useInvitation.mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });
  });

  it("renders the loading state", () => {
    expect(renderPage().container).toBeTruthy();
  });

  it("blocks an existing username-only invitation before showing account setup", () => {
    setupMocks.useInvitation.mockReturnValue({
      data: { ...invitation, email: null },
      isLoading: false,
      error: null,
    });

    renderPage();

    expect(screen.getByText("Account Setup Unavailable")).toBeInTheDocument();
    expect(
      screen.getByText(USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Create Password/)).not.toBeInTheDocument();
    expect(screen.queryByText("Go to sign in")).not.toBeInTheDocument();
    expect(setupMocks.acceptInvitation).not.toHaveBeenCalled();
  });

  it("shows account setup for an email-backed invitation", () => {
    setupMocks.useInvitation.mockReturnValue({
      data: invitation,
      isLoading: false,
      error: null,
    });

    renderPage();

    expect(screen.getByText(/Create Password/)).toBeInTheDocument();
    expect(
      screen.getByText("Accept Invitation & Create Account"),
    ).toBeInTheDocument();
  });

  it("keeps the form available and succeeds when backend acceptance is retried", async () => {
    setupMocks.useInvitation.mockReturnValue({
      data: invitation,
      isLoading: false,
      error: null,
    });
    setupMocks.acceptInvitation
      .mockRejectedValueOnce(new Error("temporary backend failure"))
      .mockResolvedValueOnce(undefined);

    renderPage();
    fireEvent.change(screen.getByLabelText(/Create Password/), {
      target: { value: "StrongPassword123!" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password/), {
      target: { value: "StrongPassword123!" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Accept Invitation & Create Account",
      }),
    );

    expect(
      await screen.findByText(
        "Failed to accept invitation: temporary backend failure",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Accept Invitation & Create Account",
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Accept Invitation & Create Account",
      }),
    );

    await waitFor(() => {
      expect(setupMocks.acceptInvitation).toHaveBeenCalledTimes(2);
      expect(invitationAuthMocks.signInInvitedUser).toHaveBeenCalledWith(
        "teacher@example.com",
        "StrongPassword123!",
      );
    });
  });
});
