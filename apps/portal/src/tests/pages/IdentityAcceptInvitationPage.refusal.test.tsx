/**
 * BP-BLUEPRINT-0469-R03-AC-001: a replayed, expired, revoked or swapped-subject
 * invitation link all show one generic failure. The backend answers every one
 * of them with the single envelope code IDENTITY.INVITATION.REFUSED (whatever
 * the HTTP status); this suite runs the REAL error map, so the page must render
 * the same approved copy for each and never reveal which reason applied.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "e".repeat(64);

const identity = vi.hoisted(() => ({ acceptIdentityInvitation: vi.fn() }));
const auth = vi.hoisted(() => ({ refreshUserData: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/identity/identity-api")>();
  return { ...actual, acceptIdentityInvitation: identity.acceptIdentityInvitation };
});
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ refreshUserData: auth.refreshUserData }) }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigate,
    useLocation: () => ({ pathname: "/identity/accept", search: "", hash: `#t=${TOKEN}`, state: null, key: "k" }),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
  };
});

import IdentityAcceptInvitationPage from "@/pages/identity/IdentityAcceptInvitationPage";
import { IDENTITY_INVITATION_REFUSAL_COPY } from "@/lib/api/identity/identity-error-map";

function refusal(status: number) {
  return {
    isAxiosError: true,
    response: { status, headers: {}, data: { error: { code: "IDENTITY.INVITATION.REFUSED" } } },
  };
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <IdentityAcceptInvitationPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BP-BLUEPRINT-0469-R03-AC-001 invitation refusals are one generic failure", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ["replayed (already consumed)", 409],
    ["expired", 410],
    ["revoked", 403],
    ["swapped subject (different mailbox)", 400],
  ])("BP-BLUEPRINT-0469-R03-AC-001 a %s link shows the one generic refusal", async (_reason, status) => {
    identity.acceptIdentityInvitation.mockRejectedValueOnce(refusal(status));
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /accept/i }));

    expect(await screen.findByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy();
    expect(auth.refreshUserData).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(document.body.textContent ?? "").not.toMatch(/expired|revoked|already|different|mailbox|consumed/i);
  });

  it("BP-BLUEPRINT-0469-R03-AC-001 every refusal renders identical page text", async () => {
    const texts: string[] = [];
    for (const status of [400, 403, 409, 410]) {
      identity.acceptIdentityInvitation.mockRejectedValueOnce(refusal(status));
      const { unmount } = renderPage();
      fireEvent.click(screen.getByRole("button", { name: /accept/i }));
      await waitFor(() => expect(screen.getByText(IDENTITY_INVITATION_REFUSAL_COPY)).toBeTruthy());
      texts.push(document.body.textContent ?? "");
      unmount();
    }
    expect(new Set(texts).size).toBe(1);
  });
});
