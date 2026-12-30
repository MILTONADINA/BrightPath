/**
 * US-21.6 / FR-015 / FR-002: GET /identity/contexts answers at most 100 contexts
 * a page. When the server says the list is incomplete the picker still lists
 * what it was given and says plainly that more schools exist; a complete
 * answer shows no such message.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IDENTITY_COPY } from "@/components/identity/identity-copy";

const h = vi.hoisted(() => ({ listContexts: vi.fn() }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  listIdentityContexts: h.listContexts,
}));

import IdentityContextsPage from "../IdentityContextsPage";

const TENANT = "0a000000-0000-4000-8000-00000000000a";
const SCHOOL_1 = "1a000000-0000-4000-8000-00000000001a";
const SCHOOL_2 = "1b000000-0000-4000-8000-00000000001b";

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <IdentityContextsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("US-21.6 FR-015 FR-002 contexts page completeness", () => {
  beforeEach(() => h.listContexts.mockReset());

  it("says more contexts exist when the server answers an incomplete page it cannot continue", async () => {
    h.listContexts.mockResolvedValue({
      items: [
        { tenant_id: TENANT, organization_id: SCHOOL_1 },
        { tenant_id: TENANT, organization_id: SCHOOL_2 },
      ],
      complete: false,
      next_cursor: null,
    });
    renderPage();
    expect(await screen.findByTestId("identity-more-contexts")).toHaveTextContent(IDENTITY_COPY.context.more);
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("shows no such message for a complete answer", async () => {
    h.listContexts.mockResolvedValue({
      items: [{ tenant_id: TENANT, organization_id: SCHOOL_1 }],
      complete: true,
      next_cursor: null,
    });
    renderPage();
    expect(await screen.findAllByRole("button")).toHaveLength(1);
    expect(screen.queryByTestId("identity-more-contexts")).not.toBeInTheDocument();
  });

  it("treats an answer from an older server without next_cursor as complete", async () => {
    h.listContexts.mockResolvedValue({ items: [{ tenant_id: TENANT, organization_id: SCHOOL_1 }], complete: true });
    renderPage();
    expect(await screen.findAllByRole("button")).toHaveLength(1);
    expect(screen.queryByTestId("identity-more-contexts")).not.toBeInTheDocument();
  });
});
