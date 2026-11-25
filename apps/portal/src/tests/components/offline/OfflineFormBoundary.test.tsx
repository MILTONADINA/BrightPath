// Feature 27 FR-006, FR-007, US-27.2 (BP-PORTAL-OFFLINE-BOUNDARY-001):
// mounted portal workflow forms guard their submit while offline, persist
// nothing on the device without a custody approval (none in release 1,
// O-27-2), and never auto-submit on reconnect.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import en from "@/i18n/languages/en/common.json";
import { PORTAL_CUSTODY_APPROVALS, type PortalCustodyApproval } from "@/lib/offline/portal-offline-custody";
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";
import { GuardedSubmitButton } from "@/components/offline/GuardedSubmitButton";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], en);
      return typeof value === "string" ? value : key;
    },
  }),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "principal-1" },
    profile: { id: "principal-1", tenant_id: "tenant-1", school_id: "org-1", organization_id: "org-1" },
    roles: [{ role: "admin" }],
    isLoading: false,
    hasRole: () => true,
    getCurrentTenantId: () => "tenant-1",
    getCurrentOrganizationId: () => "org-1",
    getCurrentSchoolId: () => "org-1",
  }),
}));

vi.mock("@/lib/production-logger", () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const updateSchool = vi.fn();
vi.mock("@/lib/api/settings", () => ({ updateSchool: (...args: unknown[]) => updateSchool(...args) }));
vi.mock("@/hooks/useAdmin", () => {
  // React Query structurally shares `data`, so a mounted consumer sees the SAME
  // profile object until the profile actually changes. Returning a fresh
  // literal per render breaks that contract: SchoolSettings hydrates its form
  // state in an effect keyed on the profile identity, so every render queued
  // another setState and the test spun in an infinite render loop (the suite
  // hang). Keep one stable result for the module's lifetime.
  const data = { id: "org-1", name: "Test School" };
  const result = { data, isLoading: false, error: null, refetch: vi.fn() };
  return { useSchoolProfile: () => result };
});
vi.mock("@/components/settings/SchoolCommunicationSettingsCard", () => ({
  SchoolCommunicationSettingsCard: () => <div data-testid="SchoolCommunicationSettingsCard" />,
}));

import { SchoolSettings } from "@/components/settings/SchoolSettings";

// Test-only approval injected through props; production stays empty (O-27-2).
const TEST_APPROVALS: readonly PortalCustodyApproval[] = Object.freeze([
  { workflowId: "test.workflow", dataClass: "test_class", maxAgeHours: 24 },
]);

const idbOpen = vi.fn();
const cachesOpen = vi.fn();
let setItemSpy: ReturnType<typeof vi.spyOn>;

function setBrowserOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => value });
  act(() => {
    window.dispatchEvent(new Event(value ? "online" : "offline"));
  });
}

beforeEach(() => {
  localStorage.clear();
  idbOpen.mockReset();
  cachesOpen.mockReset();
  updateSchool.mockReset();
  vi.stubGlobal("indexedDB", { open: idbOpen, deleteDatabase: vi.fn() });
  vi.stubGlobal("caches", { open: cachesOpen, keys: vi.fn(async () => []), delete: vi.fn() });
  setItemSpy = vi.spyOn(Storage.prototype, "setItem");
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => true });
});

afterEach(() => {
  setItemSpy.mockRestore();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("FR-006 offline submit guard on a workflow form", () => {
  it("FR-006 offline disables the submit with an accessible explanation and writes nothing on the device", () => {
    const onSubmit = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <OfflineFormBoundary workflowId="students.create" dataClass="learner_record" online={false}>
          <button type="submit">Create Student</button>
        </OfflineFormBoundary>
      </form>,
    );
    const submit = screen.getByRole("button", { name: "Create Student" });
    expect(submit).toBeDisabled();
    const explanation = screen.getByTestId("offline-submit-explanation");
    expect(submit.getAttribute("aria-describedby")).toContain(explanation.id);
    expect(explanation.textContent).toContain("Nothing is saved on this device.");
    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(idbOpen).not.toHaveBeenCalled();
    expect(cachesOpen).not.toHaveBeenCalled();
  });

  it("FR-006 GuardedSubmitButton follows the boundary and is simply enabled again online", () => {
    const { rerender } = render(
      <OfflineFormBoundary workflowId="students.create" dataClass="learner_record" online={false} guard={false}>
        <GuardedSubmitButton>Save</GuardedSubmitButton>
      </OfflineFormBoundary>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getAllByTestId("offline-submit-explanation")).toHaveLength(1);
    rerender(
      <OfflineFormBoundary workflowId="students.create" dataClass="learner_record" online guard={false}>
        <GuardedSubmitButton>Save</GuardedSubmitButton>
      </OfflineFormBoundary>,
    );
    expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();
  });
});

describe("FR-007 custody boundary is deny-by-default", () => {
  it("FR-007 release 1 approves no workflow, so no chip and no notice render", () => {
    expect(PORTAL_CUSTODY_APPROVALS).toEqual([]);
    render(
      <OfflineFormBoundary workflowId="students.create" dataClass="learner_record" online={false}>
        <button type="submit">Create Student</button>
      </OfflineFormBoundary>,
    );
    expect(screen.queryByTestId("local-draft-chip")).toBeNull();
    expect(screen.queryByTestId("local-draft-denied")).toBeNull();
    expect(screen.queryByText("Saved on this device only")).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});

describe("US-27.2 approved draft never auto-submits on reconnect", () => {
  it("US-27.2 an injected approval shows 'Saved on this device only' and reconnect submits nothing", () => {
    const onSubmitDraft = vi.fn(async () => undefined);
    const ui = (online: boolean) => (
      <OfflineFormBoundary
        workflowId="test.workflow"
        dataClass="test_class"
        approvals={TEST_APPROVALS}
        online={online}
        onSubmitDraft={onSubmitDraft}
      >
        {({ draft }) => (
          <button type="button" onClick={() => draft.save({ note: "hello" })}>
            keep draft
          </button>
        )}
      </OfflineFormBoundary>
    );
    const { rerender } = render(ui(false));
    fireEvent.click(screen.getByRole("button", { name: "keep draft" }));
    expect(screen.getByText("Saved on this device only")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

    rerender(ui(true));
    setBrowserOnline(true);
    expect(onSubmitDraft).not.toHaveBeenCalled();
    expect(screen.getByText("Saved on this device only")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Submit" })).not.toBeDisabled();
  });
});

describe("US-27.2 mounted page carries the guard", () => {
  it("US-27.2 School settings Save is inside the offline boundary and disabled while offline", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <SchoolSettings />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const boundary = document.querySelector('[data-testid="offline-form-boundary"][data-workflow-id="school.settings.save"]');
    expect(boundary).not.toBeNull();
    const save = screen.getByText("Save Settings").closest("button") as HTMLButtonElement;
    expect(boundary?.contains(save)).toBe(true);
    expect(save).not.toBeDisabled();

    setBrowserOnline(false);
    expect(save).toBeDisabled();
    expect(screen.getByTestId("offline-submit-explanation")).toBeTruthy();
    expect(updateSchool).not.toHaveBeenCalled();
    expect(idbOpen).not.toHaveBeenCalled();
    expect(cachesOpen).not.toHaveBeenCalled();
  });
});
