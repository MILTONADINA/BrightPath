import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SessionAwareIndex from "@/pages/SessionAwareIndex";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  user: null as { id: string } | null,
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("@/pages/Index", () => ({
  default: () => <h1>BrightPath launcher</h1>,
}));

describe("SessionAwareIndex", () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.user = null;
  });

  it("keeps an unauthenticated visitor on the launcher", () => {
    const view = render(<SessionAwareIndex />);

    expect(view.getByRole("heading", { name: "BrightPath launcher" })).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("preserves the returning-user redirect through the authenticated shell", async () => {
    mocks.user = { id: "user-1" };

    render(<SessionAwareIndex />);

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith("/auth", { replace: true });
    });
  });
});
