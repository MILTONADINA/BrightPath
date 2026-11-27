/**
 * US-75.1 — Recurring mandate is its own operation (portal view).
 * A mandate is shown read-only with its exact amount and state; release 1
 * renders no mandate initiation control, and the disabled-operation code
 * yields the disabled page with no row data.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ get: vi.fn(), online: { isOnline: true } }));

vi.mock("@/lib/api/backend-api-client", () => ({ backendApi: { get: mocks.get } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => "11111111-1111-4111-8111-111111111111" }),
}));
vi.mock("@/hooks/useOffline", () => ({ useNetworkStatus: () => mocks.online }));

import { ALLOWED_BUTTONS, ORG_ID, apiError, okPage, operation, renderPage } from "./payment-operations.test-helpers";

describe("US-75.1 recurring mandate in the payment-operations view", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.online.isOnline = true;
  });
  afterEach(() => vi.clearAllMocks());

  it("lists a mandate with its exact amount, symbol, ISO code and a labelled state chip", async () => {
    const mandate = operation({ operation: "MANDATE", state: "REQUESTED", amount_minor: "150000", currency: "KES" });
    mocks.get.mockResolvedValue(okPage([mandate]));
    renderPage();

    const row = await screen.findByTestId(`payment-operation-row-${mandate.id}`);
    expect(within(row).getByText("Recurring mandate")).toBeInTheDocument();
    expect(within(row).getByText("KSh 1,500.00 KES")).toBeInTheDocument();
    const chip = within(row).getByTestId("payment-operation-state-REQUESTED");
    expect(chip).toHaveTextContent("Requested");
    expect(chip.querySelector("svg")).not.toBeNull();
  });

  it("requests only the school-scoped first page of 25 from the backend", async () => {
    mocks.get.mockResolvedValue(okPage([operation()]));
    renderPage();
    await screen.findByText("Recurring mandate");
    expect(mocks.get).toHaveBeenCalledWith("/finance/operations", {
      params: { organization_id: ORG_ID, limit: 25 },
    });
  });

  it("renders no mandate initiation control in release 1", async () => {
    mocks.get.mockResolvedValue(okPage([operation({ operation: "MANDATE" })]));
    renderPage();
    await screen.findByText("Recurring mandate");
    const labels = screen.queryAllByRole("button").map((b) => b.textContent?.trim());
    expect(labels.every((label) => ALLOWED_BUTTONS.includes(label ?? ""))).toBe(true);
    expect(screen.queryByRole("button", { name: /mandate|create|new|start/i })).toBeNull();
    expect(screen.getByTestId("payment-operations-disabled-notice")).toHaveTextContent(/not\s+enabled/i);
  });

  it.each(["RELEASE_AUTHORITY_UNAVAILABLE", "RELEASE.OPERATION.DISABLED"])(
    "shows the disabled page for %s, discriminated by code, with no operation data",
    async (code) => {
      // Status deliberately differs from the code's usual status: the code decides.
      mocks.get.mockRejectedValue(apiError(code === "RELEASE.OPERATION.DISABLED" ? 404 : 503, code));
      renderPage();
      const denied = await screen.findByTestId("payment-operations-denied");
      expect(denied).toHaveTextContent("Payment operations are not enabled for this release");
      expect(screen.queryByRole("table")).toBeNull();
      expect(screen.queryByTestId("payment-operations-error")).toBeNull();
    },
  );
});
