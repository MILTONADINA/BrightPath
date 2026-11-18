import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * US-08.1 (feature 08, BP-BLUEPRINT-0022-AC-001): each country, language and
 * provider cell reads "Evidenced" or "Not yet available" in text; there is no
 * "coming soon"; loading, empty, error, denied and offline states exist.
 */
const mockGet = vi.fn();
vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));
let online = true;
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => online }));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import ProfileClaimsPanel from "./ProfileClaimsPanel";

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProfileClaimsPanel />
    </QueryClientProvider>,
  );
}

const view = {
  profile: { profile_key: "first-school-portal-v1", version: 2 },
  cells: [
    { dimension: "country", subject: "KE", label: "Kenya", status: "EVIDENCED" },
    { dimension: "country", subject: "GH", label: "Ghana", status: "UNAVAILABLE" },
    { dimension: "locale", subject: "sw", label: "Kiswahili", status: "UNAVAILABLE" },
    { dimension: "provider", subject: "mpesa", label: "M-Pesa", status: "UNAVAILABLE" },
  ],
};

describe("US-08.1 Profile Claims panel", () => {
  beforeEach(() => {
    mockGet.mockReset();
    online = true;
  });

  it("labels every cell Evidenced or Not yet available, in text, never coming soon", async () => {
    mockGet.mockResolvedValue({ data: view });
    renderPanel();
    const kenya = (await screen.findByText("Kenya")).closest("tr") as HTMLElement;
    expect(within(kenya).getByText("Evidenced")).toBeInTheDocument();
    for (const name of ["Ghana", "Kiswahili", "M-Pesa"]) {
      const row = screen.getByText(name).closest("tr") as HTMLElement;
      expect(within(row).getByText("Not yet available")).toBeInTheDocument();
    }
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(screen.getByText(/Countries \(1 of 2 evidenced\)/)).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith("/profile/claims");
    expect(screen.queryByRole("button", { name: /edit|enable|add/i })).toBeNull();
  });

  it("says no active profile means nothing is available", async () => {
    mockGet.mockResolvedValue({
      data: { profile: null, cells: view.cells.map((c) => ({ ...c, status: "UNAVAILABLE" })) },
    });
    renderPanel();
    expect(await screen.findByText(/No active signed release profile/)).toBeInTheDocument();
    expect(screen.queryByText("Evidenced")).toBeNull();
  });

  it("shows the empty state when no cell exists", async () => {
    mockGet.mockResolvedValue({ data: { profile: null, cells: [] } });
    renderPanel();
    expect(await screen.findByText("No profile cells")).toBeInTheDocument();
  });

  it("shows the denied state for a caller without the capability", async () => {
    mockGet.mockRejectedValue({
      response: { status: 403, data: { error: { code: "PROFILE.CAPABILITY.NOT_GRANTED" } } },
    });
    renderPanel();
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("shows the error state with a keyboard-reachable retry", async () => {
    mockGet.mockRejectedValue({ response: { status: 500, data: {} } });
    renderPanel();
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("is online-only: offline shows the notice and makes no request", () => {
    online = false;
    renderPanel();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("shows the loading state while the request is pending", () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    renderPanel();
    expect(screen.getByText("Loading profile claims")).toBeInTheDocument();
  });
});
