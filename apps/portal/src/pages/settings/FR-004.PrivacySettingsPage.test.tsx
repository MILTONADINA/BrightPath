import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

/**
 * FR-004 (feature 08; BP-BLUEPRINT-0455-R03-AC-001,
 * BP-BLUEPRINT-0433-FRESH028-AC-001; Screen Requirements: privacy settings):
 * operational telemetry, product analytics, crash diagnostics and session
 * replay are shown as four separate inventories, each with its own approval
 * from the profile. Approving operations never makes analytics, crash or
 * replay approved, a missing cell is "Not approved", and no analytics, crash
 * or replay toggle renders. Denied, error and offline states exist.
 */
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
let online = true;
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => online }));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/hooks/useUserConsents", () => ({
  useUserConsents: () => ({
    statuses: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    setConsent: { isPending: false, mutate: vi.fn() },
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/utils/download", () => ({ downloadBlob: vi.fn() }));

import PrivacySettingsPage from "./PrivacySettingsPage";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <PrivacySettingsPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function claims(cells: { dimension: string; subject: string; label: string; status: string }[]) {
  return { data: { profile: { profile_key: "first-school-portal-v1", version: 2 }, cells } };
}

function inventory(label: string): HTMLElement {
  return screen.getByText(label).closest("li") as HTMLElement;
}

const TOGGLE_NAME = /analytics|crash|replay|telemetry/i;

function expectNoTelemetryToggle() {
  for (const role of ["switch", "checkbox"] as const) {
    expect(screen.queryAllByRole(role, { name: TOGGLE_NAME })).toHaveLength(0);
  }
  expect(screen.queryAllByRole("button", { name: TOGGLE_NAME })).toHaveLength(0);
  const section = screen.queryByRole("region", { name: "Telemetry and providers" });
  if (section) {
    expect(within(section).queryAllByRole("switch")).toHaveLength(0);
    expect(within(section).queryAllByRole("checkbox")).toHaveLength(0);
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  }
}

describe("FR-004 Privacy settings telemetry stance", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    online = true;
  });

  it("shows four separate inventories; only the approved one reads Approved", async () => {
    mockGet.mockResolvedValue(
      claims([
        { dimension: "telemetry", subject: "OPERATIONS", label: "Operational telemetry", status: "EVIDENCED" },
        { dimension: "telemetry", subject: "ANALYTICS", label: "Product analytics", status: "UNAVAILABLE" },
      ]),
    );
    renderPage();
    await screen.findByText(/Release profile first-school-portal-v1/);
    expect(within(inventory("Operational telemetry")).getByText("Approved")).toBeInTheDocument();
    // Refused cell and missing cells: neither borrows the operations approval.
    for (const label of ["Product analytics", "Crash diagnostics", "Session replay"]) {
      expect(within(inventory(label)).getByText("Not approved")).toBeInTheDocument();
      expect(within(inventory(label)).queryByText("Approved")).toBeNull();
    }
    expectNoTelemetryToggle();
    expect(mockGet).toHaveBeenCalledWith("/profile/claims");
  });

  it("renders no toggle even when an analytics inventory is approved", async () => {
    mockGet.mockResolvedValue(
      claims([
        { dimension: "telemetry", subject: "ANALYTICS", label: "Product analytics", status: "EVIDENCED" },
      ]),
    );
    renderPage();
    await screen.findByText(/Release profile first-school-portal-v1/);
    expect(within(inventory("Product analytics")).getByText("Approved")).toBeInTheDocument();
    expect(within(inventory("Operational telemetry")).getByText("Not approved")).toBeInTheDocument();
    expectNoTelemetryToggle();
  });

  it("treats a profile without a telemetry dimension as nothing approved", async () => {
    mockGet.mockResolvedValue(
      claims([{ dimension: "country", subject: "KE", label: "Kenya", status: "EVIDENCED" }]),
    );
    renderPage();
    await screen.findByText(/Release profile first-school-portal-v1/);
    expect(screen.getAllByText("Not approved")).toHaveLength(4);
    expect(screen.queryByText("Approved")).toBeNull();
    expect(screen.getByText(/Providers \(0 of 0 approved\)|Providers \(0 of 0 evidenced\)/)).toBeInTheDocument();
    expectNoTelemetryToggle();
  });

  it("lists providers from the profile with their own status", async () => {
    mockGet.mockResolvedValue(
      claims([
        { dimension: "provider", subject: "mpesa", label: "M-Pesa", status: "UNAVAILABLE" },
        { dimension: "provider", subject: "smtp", label: "Email relay", status: "EVIDENCED" },
      ]),
    );
    renderPage();
    const mpesa = (await screen.findByText("M-Pesa")).closest("tr") as HTMLElement;
    expect(within(mpesa).getByText("Not yet available")).toBeInTheDocument();
    const relay = screen.getByText("Email relay").closest("tr") as HTMLElement;
    expect(within(relay).getByText("Evidenced")).toBeInTheDocument();
  });

  it("shows the denied state and no inventory as approved", async () => {
    mockGet.mockRejectedValue({
      response: { status: 403, data: { error: { code: "PROFILE.CAPABILITY.NOT_GRANTED" } } },
    });
    renderPage();
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(screen.queryByText("Approved")).toBeNull();
    expectNoTelemetryToggle();
  });

  it("shows the error state with retry", async () => {
    mockGet.mockRejectedValue({ response: { status: 500 } });
    renderPage();
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("Approved")).toBeNull();
  });

  it("shows the online-only notice offline and never reads the profile", () => {
    online = false;
    renderPage();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryByText("Approved")).toBeNull();
    expectNoTelemetryToggle();
  });
});
