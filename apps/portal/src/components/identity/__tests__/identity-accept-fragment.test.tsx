/**
 * Feature 96 O-96-3 + FR-019: the emitted invitation link is `/accept#t=<token>`.
 * The identity acceptance page reads the token from the fragment and accepts
 * through POST /identity/invitations/accept (never the server-denied
 * /onboarding/invitation/accept).
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const backend = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: backend }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ refreshUserData: vi.fn() }),
}));

import IdentityAcceptInvitationPage from "@/pages/identity/IdentityAcceptInvitationPage";
import AcceptInvitation from "@/pages/AcceptInvitation";
import { IDENTITY_COPY } from "../identity-copy";

const TOKEN = "a".repeat(64);

describe("invitation link /accept#t= reaches the identity acceptance", () => {
  it("accepts through POST /identity/invitations/accept with the fragment token", async () => {
    backend.post.mockResolvedValueOnce({ data: { accepted: true } });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
        <MemoryRouter initialEntries={[`/accept#t=${TOKEN}`]}>
          <Routes>
            <Route path="/accept" element={<AcceptInvitation />} />
            <Route path="/identity/accept" element={<IdentityAcceptInvitationPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await userEvent.setup().click(await screen.findByRole("button", { name: IDENTITY_COPY.accept.submit }));
    await waitFor(() => expect(backend.post).toHaveBeenCalled());
    const [path, body] = backend.post.mock.calls[0];
    expect(path).toBe("/identity/invitations/accept");
    expect(body.token).toBe(TOKEN);
    expect(backend.post.mock.calls.some((c) => String(c[0]).includes("onboarding/invitation"))).toBe(false);
  });
});
