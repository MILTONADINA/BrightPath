/**
 * US-75.2 — Payout is its own operation (portal view).
 * A payout is visible read-only with no approve or initiation control in
 * release 1, and a denial exposes no operation data from any school.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ get: vi.fn(), online: { isOnline: true } }));

vi.mock("@/lib/api/backend-api-client", () => ({ backendApi: { get: mocks.get } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => "11111111-1111-4111-8111-111111111111" }),
}));
vi.mock("@/hooks/useOffline", () => ({ useNetworkStatus: () => mocks.online }));

import { ALLOWED_BUTTONS, OTHER_ORG_ID, apiError, okPage, operation, renderPage } from "./payment-operations.test-helpers";

describe("US-75.2 payout in the payment-operations view", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.online.isOnline = true;
  });
  afterEach(() => vi.clearAllMocks());

  it("shows a payout awaiting the provider with a text-and-icon chip", async () => {
    const payout = operation({ operation: "PAYOUT", state: "AWAITING_PROVIDER", amount_minor: "250000", currency: "NGN" });
    mocks.get.mockResolvedValue(okPage([payout]));
    renderPage();
    const row = await screen.findByTestId(`payment-operation-row-${payout.id}`);
    expect(within(row).getByText("Payout")).toBeInTheDocument();
    expect(within(row).getByText("₦ 2,500.00 NGN")).toBeInTheDocument();
    const chip = within(row).getByTestId("payment-operation-state-AWAITING_PROVIDER");
    expect(chip).toHaveTextContent("Awaiting provider");
    expect(chip.querySelector("svg")).not.toBeNull();
  });

  it("renders no approve, payout or initiation control in release 1", async () => {
    mocks.get.mockResolvedValue(okPage([operation({ operation: "PAYOUT", state: "REQUESTED" })]));
    renderPage();
    await screen.findByText("Payout");
    expect(screen.queryByRole("button", { name: /approve|payout|pay out|send|create/i })).toBeNull();
    const labels = screen.queryAllByRole("button").map((b) => b.textContent?.trim());
    expect(labels.every((label) => ALLOWED_BUTTONS.includes(label ?? ""))).toBe(true);
  });

  it.each([
    [403, "FORBIDDEN"],
    [403, "PROVIDER.OPERATION.NOT_ADMITTED"],
    [403, "PROVIDER.ACCOUNT.MISMATCH"],
  ])("shows the denied page for %s %s without any operation data", async (status, code) => {
    mocks.get.mockRejectedValue(apiError(status, code, "req-denied-1"));
    renderPage();
    const denied = await screen.findByTestId("payment-operations-denied");
    expect(denied).toHaveTextContent("You do not have access to payment operations");
    expect(screen.queryByRole("table")).toBeNull();
    expect(document.body.textContent).not.toContain("req-denied-1");
  });

  it("rejects a page carrying another school's operation instead of rendering it", async () => {
    const foreign = operation({ operation: "PAYOUT", organization_id: OTHER_ORG_ID, amount_minor: "999900" });
    mocks.get.mockResolvedValue(okPage([foreign]));
    renderPage();
    expect(await screen.findByTestId("payment-operations-error")).toBeInTheDocument();
    expect(screen.queryByText("Payout")).toBeNull();
    expect(screen.queryByText(/9,999\.00/)).toBeNull();
  });
});
