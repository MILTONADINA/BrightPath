import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

/**
 * US-08.1 / FR-001 (feature 08, BP-BLUEPRINT-0022-AC-001): on the tenant
 * country settings, each country, preset and provider reads "Evidenced" or
 * "Not yet available" from GET /profile/claims; a missing cell is not yet
 * available; no "coming soon"; loading, empty, error, denied and offline
 * states exist; no edit/enable control renders.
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
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { tenant_id: "tenant-1" } }),
}));
let presetState: Record<string, unknown> = {};
vi.mock("@/hooks/useCountryPreset", () => ({
  useCountryPreset: () => presetState,
}));

import CountryPresetPage from "./CountryPresetPage";
import CountriesManager from "./CountriesManager";

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const kenyaPreset = {
  id: "preset-ke",
  country_code: "KE",
  name: "Kenya CBC",
  country_name: "Kenya",
  currency: "KES",
  timezone: "Africa/Nairobi",
  language: "en",
  grading_system: "CBC",
  formats: { date: "DD/MM/YYYY" },
};

const view = {
  profile: { profile_key: "first-school-portal-v1", version: 2 },
  cells: [
    { dimension: "country", subject: "KE", label: "Kenya", status: "EVIDENCED" },
    { dimension: "country", subject: "GH", label: "Ghana", status: "UNAVAILABLE" },
    { dimension: "locale", subject: "en", label: "English", status: "EVIDENCED" },
    { dimension: "provider", subject: "mpesa", label: "M-Pesa", status: "UNAVAILABLE" },
    { dimension: "provider", subject: "smtp", label: "Email relay", status: "EVIDENCED" },
  ],
};

const denied = {
  response: { status: 403, data: { error: { code: "PROFILE.CAPABILITY.NOT_GRANTED" } } },
};

function rowOf(name: string): HTMLElement {
  return screen.getByText(name).closest("tr") as HTMLElement;
}

describe("US-08.1 Country preset page", () => {
  beforeEach(() => {
    mockGet.mockReset();
    online = true;
    presetState = { preset: kenyaPreset, isLoading: false, error: null, reload: vi.fn() };
  });

  it("shows evidenced cells as Evidenced and a missing preset cell as Not yet available", async () => {
    mockGet.mockResolvedValue({ data: view });
    renderWithClient(<CountryPresetPage />);
    const country = (await screen.findByText("Kenya (KE)")).closest("dd") as HTMLElement;
    expect(within(country).getByText("Evidenced")).toBeInTheDocument();
    // No "preset" cell exists for this preset: it is not yet available.
    const preset = screen.getByText("Kenya CBC").closest("dd") as HTMLElement;
    expect(within(preset).getByText("Not yet available")).toBeInTheDocument();
    expect(within(rowOf("M-Pesa")).getByText("Not yet available")).toBeInTheDocument();
    expect(within(rowOf("Email relay")).getByText("Evidenced")).toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(mockGet).toHaveBeenCalledWith("/profile/claims");
  });

  it("renders no edit, enable, request or disabled control", async () => {
    mockGet.mockResolvedValue({ data: view });
    renderWithClient(<CountryPresetPage />);
    await screen.findByText("Kenya (KE)");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
  });

  it("shows the empty state when no preset is configured", async () => {
    mockGet.mockResolvedValue({ data: view });
    presetState = { preset: null, isLoading: false, error: null, reload: vi.fn() };
    renderWithClient(<CountryPresetPage />);
    expect(await screen.findByText("No country preset configured")).toBeInTheDocument();
  });

  it("shows the denied state and no retry for a caller without the capability", async () => {
    mockGet.mockRejectedValue(denied);
    renderWithClient(<CountryPresetPage />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.queryByText("Evidenced")).toBeNull();
  });

  it("shows the error state with retry when the claims read fails", async () => {
    mockGet.mockRejectedValue({ response: { status: 500 } });
    renderWithClient(<CountryPresetPage />);
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("Evidenced")).toBeNull();
  });

  it("shows only the online-only notice when offline and never reads", () => {
    online = false;
    renderWithClient(<CountryPresetPage />);
    expect(screen.getAllByText(/You are offline/).length).toBeGreaterThan(0);
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryByText("Kenya (KE)")).toBeNull();
  });

  it("shows the loading state while the claims read is pending", () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    renderWithClient(<CountryPresetPage />);
    expect(screen.getByText("Loading country evidence")).toBeInTheDocument();
  });
});

describe("US-08.1 Countries manager", () => {
  beforeEach(() => {
    mockGet.mockReset();
    online = true;
  });

  it("lists each country with its own status in text and no control", async () => {
    mockGet.mockResolvedValue({ data: view });
    renderWithClient(<CountriesManager />);
    expect(within(await screen.findByText("Kenya").then((el) => el.closest("tr") as HTMLElement)).getByText("Evidenced")).toBeInTheDocument();
    expect(within(rowOf("Ghana")).getByText("Not yet available")).toBeInTheDocument();
    expect(screen.getByText(/Countries \(1 of 2 evidenced\)/)).toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("shows the empty state when the profile names no country", async () => {
    mockGet.mockResolvedValue({ data: { profile: null, cells: [] } });
    renderWithClient(<CountriesManager />);
    expect(await screen.findByText("No country cells")).toBeInTheDocument();
  });

  it("shows denied and offline states", async () => {
    mockGet.mockRejectedValue(denied);
    const { unmount } = renderWithClient(<CountriesManager />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    unmount();
    online = false;
    mockGet.mockReset();
    renderWithClient(<CountriesManager />);
    expect(screen.getAllByText(/You are offline/).length).toBeGreaterThan(0);
    expect(mockGet).not.toHaveBeenCalled();
  });
});
