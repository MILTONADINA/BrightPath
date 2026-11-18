import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

/**
 * US-08.3 / FR-003 (feature 08, BP-BLUEPRINT-0024-AC-001): a language is
 * shown "Evidenced" only when its locale cell is evidenced (admitted); a
 * refused or missing cell reads "Not yet available" and is never offered as
 * a choice (INV-TRUTH-003). English-only note; denied, error and offline
 * states. Accessibility settings render only evidenced preference options,
 * and an unavailable option is absent rather than disabled.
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
const updatePreference = vi.fn();
let localeState: Record<string, unknown> = {};
vi.mock("@/hooks/useLocale", () => ({ useLocale: () => localeState }));
const updateA11y = vi.fn();
let a11yState: Record<string, unknown> = {};
vi.mock("@/hooks/useAccessibility", () => ({ useAccessibility: () => a11yState }));

import LocaleSettingsPage from "./LocaleSettingsPage";
import AccessibilitySettingsPage from "./AccessibilitySettingsPage";

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const tenantLocales = [
  { id: "1", locale_code: "en", locale_name: "English", is_default: true },
  { id: "2", locale_code: "fr", locale_name: "French", is_default: false },
];

function claims(cells: { dimension: string; subject: string; label: string; status: string }[]) {
  return { data: { profile: { profile_key: "first-school-portal-v1", version: 2 }, cells } };
}

const englishOnly = claims([
  { dimension: "locale", subject: "en", label: "English", status: "EVIDENCED" },
  { dimension: "locale", subject: "sw", label: "Kiswahili", status: "UNAVAILABLE" },
]);

const denied = {
  response: { status: 403, data: { error: { code: "PROFILE.CAPABILITY.NOT_GRANTED" } } },
};

function rowOf(name: string): HTMLElement {
  const header = screen.getAllByRole("rowheader").find((el) => el.textContent === name);
  const row = header?.closest("tr");
  if (!row) throw new Error(`no language row for ${name}`);
  return row;
}

describe("US-08.3 Locale settings page", () => {
  beforeEach(() => {
    mockGet.mockReset();
    updatePreference.mockReset();
    online = true;
    localeState = {
      supportedLocales: tenantLocales,
      userPreference: { locale_code: "en", date_format: "YYYY-MM-DD", time_format: "24h", timezone: "UTC" },
      currentLocale: "en",
      isLoading: false,
      error: null,
      retry: vi.fn(),
      updatePreference,
      isUpdating: false,
    };
  });

  it("marks each language from its locale cell; missing and refused cells are not yet available", async () => {
    mockGet.mockResolvedValue(englishOnly);
    renderWithClient(<LocaleSettingsPage />);
    await screen.findByText(/Languages \(1 of 3 evidenced\)/);
    expect(within(rowOf("English")).getByText("Evidenced")).toBeInTheDocument();
    expect(within(rowOf("Kiswahili")).getByText("Not yet available")).toBeInTheDocument();
    // French is listed by the tenant but has no profile cell.
    expect(within(rowOf("French")).getByText("Not yet available")).toBeInTheDocument();
    expect(screen.getByText(/draft profile is English-only/)).toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
  });

  it("offers no language choice when English is the only evidenced language", async () => {
    mockGet.mockResolvedValue(englishOnly);
    renderWithClient(<LocaleSettingsPage />);
    await screen.findByText(/Languages \(1 of 3 evidenced\)/);
    expect(screen.queryByLabelText("Language")).toBeNull();
  });

  it("offers only evidenced languages when more than one is evidenced", async () => {
    mockGet.mockResolvedValue(
      claims([
        { dimension: "locale", subject: "en", label: "English", status: "EVIDENCED" },
        { dimension: "language", subject: "sw", label: "Kiswahili", status: "EVIDENCED" },
      ]),
    );
    renderWithClient(<LocaleSettingsPage />);
    const select = await screen.findByLabelText("Language");
    fireEvent.mouseDown(select);
    const listbox = await screen.findByRole("listbox");
    expect(within(listbox).getByText("English")).toBeInTheDocument();
    expect(within(listbox).getByText("Kiswahili")).toBeInTheDocument();
    expect(within(listbox).queryByText("French")).toBeNull();
    fireEvent.click(within(listbox).getByText("Kiswahili"));
    expect(updatePreference).toHaveBeenCalledWith({ locale_code: "sw" });
  });

  it("treats a profile with no locale dimension as every language not yet available", async () => {
    mockGet.mockResolvedValue(claims([{ dimension: "country", subject: "KE", label: "Kenya", status: "EVIDENCED" }]));
    renderWithClient(<LocaleSettingsPage />);
    await screen.findByText(/Languages \(0 of 2 evidenced\)/);
    expect(screen.queryByText("Evidenced")).toBeNull();
    expect(screen.queryByLabelText("Language")).toBeNull();
  });

  it("shows the denied state and no language list", async () => {
    mockGet.mockRejectedValue(denied);
    renderWithClient(<LocaleSettingsPage />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "English" })).toBeNull();
  });

  it("shows the error state with retry", async () => {
    mockGet.mockRejectedValue({ response: { status: 503 } });
    renderWithClient(<LocaleSettingsPage />);
    expect(await screen.findByText("Temporarily unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows only the online-only notice when offline and renders no control", () => {
    online = false;
    renderWithClient(<LocaleSettingsPage />);
    expect(screen.getAllByText(/You are offline/).length).toBeGreaterThan(0);
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
  });
});

describe("US-08.3 Accessibility settings page", () => {
  beforeEach(() => {
    mockGet.mockReset();
    updateA11y.mockReset();
    online = true;
    a11yState = {
      preferences: { large_text: true, high_contrast: false, reduce_motion: false },
      isLoading: false,
      error: null,
      updatePreference: updateA11y,
      isUpdating: false,
    };
  });

  it("renders only evidenced options; unavailable ones are absent, not disabled", async () => {
    mockGet.mockResolvedValue(
      claims([
        { dimension: "accessibility", subject: "large_text", label: "Large text", status: "EVIDENCED" },
        { dimension: "accessibility", subject: "high_contrast", label: "High contrast", status: "UNAVAILABLE" },
      ]),
    );
    renderWithClient(<AccessibilitySettingsPage />);
    const largeText = await screen.findByRole("switch", { name: "Large text" });
    expect(largeText).toBeChecked();
    expect(screen.queryByRole("switch", { name: "High contrast" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Reduce motion" })).toBeNull();
    expect(screen.getAllByRole("switch")).toHaveLength(1);
    for (const box of screen.getAllByRole("switch")) expect(box).not.toBeDisabled();
    fireEvent.click(largeText);
    expect(updateA11y).toHaveBeenCalledWith({ large_text: false });
  });

  it("shows the empty state and no switch when no preference is evidenced", async () => {
    mockGet.mockResolvedValue(claims([]));
    renderWithClient(<AccessibilitySettingsPage />);
    expect(await screen.findByText("No accessibility preference is available yet")).toBeInTheDocument();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
  });

  it("shows denied and offline states", async () => {
    mockGet.mockRejectedValue(denied);
    const { unmount } = renderWithClient(<AccessibilitySettingsPage />);
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
    unmount();
    online = false;
    mockGet.mockReset();
    renderWithClient(<AccessibilitySettingsPage />);
    expect(screen.getAllByText(/You are offline/).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
  });
});
