/**
 * INV-TRUTH-004 / US-21.6 / FR-015: GET /identity/contexts pages by
 * `next_cursor` (at most 100). The real page and picker fetch further pages on
 * demand through a fake transport (`backendApi.get`), append them, de-duplicate
 * and stop at a null cursor, so a context beyond the first page can be opened.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IDENTITY_COPY } from "@/components/identity/identity-copy";

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: h.get, post: h.post } }));

import IdentityContextsPage from "../IdentityContextsPage";
import { ContextPicker } from "@/components/identity/ContextPicker";

const TENANT = "0a000000-0000-4000-8000-00000000000a";
const S1 = "1a000000-0000-4000-8000-00000000001a";
const S2 = "1b000000-0000-4000-8000-00000000001b";
const S3 = "1c000000-0000-4000-8000-00000000001c";
const ctx = (organization_id: string) => ({ tenant_id: TENANT, organization_id });
const page = (ids: string[], next: string | null) => ({
  data: { items: ids.map(ctx), complete: next === null, next_cursor: next },
});

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <IdentityContextsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const showMore = () => screen.getByRole("button", { name: IDENTITY_COPY.context.showMore });
const rows = () => screen.getAllByRole("listitem");

describe("identity contexts paging", () => {
  beforeEach(() => {
    h.get.mockReset();
    h.post.mockReset();
  });

  it("fetches page 2 with the cursor, appends it, and removes the control at the end", async () => {
    h.get.mockResolvedValueOnce(page([S1, S2], S2)).mockResolvedValueOnce(page([S3], null));
    renderPage();
    await screen.findAllByRole("listitem");
    expect(rows()).toHaveLength(2);
    expect(h.get.mock.calls[0][1]).not.toHaveProperty("params");
    await userEvent.click(showMore());
    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(h.get.mock.calls[1][1]).toMatchObject({ params: { cursor: S2 } });
    expect(screen.queryByRole("button", { name: IDENTITY_COPY.context.showMore })).not.toBeInTheDocument();
    expect(screen.queryByTestId("identity-more-contexts")).not.toBeInTheDocument();
  });

  it("shows a context found only on page 2 once, even when page 2 repeats a school", async () => {
    h.get.mockResolvedValueOnce(page([S1, S2], S2)).mockResolvedValueOnce(page([S2, S3], null));
    renderPage();
    await screen.findAllByRole("listitem");
    await userEvent.click(showMore());
    await waitFor(() => expect(rows()).toHaveLength(3));
  });

  it("keeps page 1 and shows the error on the control when page 2 fails, then recovers on retry", async () => {
    h.get
      .mockResolvedValueOnce(page([S1, S2], S2))
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(page([S3], null));
    renderPage();
    await screen.findAllByRole("listitem");
    await userEvent.click(showMore());
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(rows()).toHaveLength(2);
    expect(showMore()).toBeInTheDocument();
    await userEvent.click(showMore());
    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("selecting a context loaded from page 2 sends that organization", async () => {
    h.get.mockResolvedValueOnce(page([S1], S1)).mockResolvedValueOnce(page([S3], null));
    h.post.mockResolvedValue({ data: ctx(S3) });
    renderPage();
    await screen.findAllByRole("listitem");
    await userEvent.click(showMore());
    await waitFor(() => expect(rows()).toHaveLength(2));
    await userEvent.click(screen.getAllByRole("button")[1]);
    await waitFor(() => expect(h.post).toHaveBeenCalled());
    expect(h.post.mock.calls[0][1]).toMatchObject({ organization_id: S3 });
  });

  it("keeps the current context marked when a further page is appended", () => {
    const common = { online: true, switching: false, failure: null, currentOrganizationId: S1, onSelect: vi.fn() };
    const view = render(<ContextPicker {...common} state={{ kind: "ready", data: [ctx(S1)] }} />);
    expect(screen.getByRole("button", { name: /Current/ })).toHaveAttribute("aria-current", "true");
    view.rerender(<ContextPicker {...common} state={{ kind: "ready", data: [ctx(S1), ctx(S3)] }} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Current/ })).toHaveAttribute("aria-current", "true");
  });
});
