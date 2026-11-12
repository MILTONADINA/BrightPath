/**
 * US-75.3 — Mobile payment prompt is its own operation (portal view).
 * An indeterminate prompt stays visibly non-actionable ("checking with the
 * provider", never a retry, INV-TRUTH-015); offline disables initiation; an
 * error shows the correlation id; pages advance by keyset cursor.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ get: vi.fn(), online: { isOnline: true } }));

vi.mock("@/lib/api/backend-api-client", () => ({ backendApi: { get: mocks.get } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => "11111111-1111-4111-8111-111111111111" }),
}));
vi.mock("@/hooks/useOffline", () => ({ useNetworkStatus: () => mocks.online }));

import { ORG_ID, apiError, okPage, operation, renderPage } from "./payment-operations.test-helpers";

describe("US-75.3 mobile payment prompt in the payment-operations view", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.online.isOnline = true;
  });
  afterEach(() => vi.clearAllMocks());

  it("shows an unknown prompt as non-actionable: 'checking with the provider', no retry", async () => {
    const prompt = operation({ operation: "PROMPT", state: "INDETERMINATE", amount_minor: "50000", currency: "KES" });
    mocks.get.mockResolvedValue(okPage([prompt]));
    renderPage();
    const row = await screen.findByTestId(`payment-operation-row-${prompt.id}`);
    expect(within(row).getByText("Mobile payment prompt")).toBeInTheDocument();
    const chip = within(row).getByTestId("payment-operation-state-INDETERMINATE");
    expect(chip).toHaveTextContent("Unknown - being checked");
    expect(chip.querySelector("svg")).not.toBeNull();
    expect(within(row).getByTestId(`payment-operation-checking-${prompt.id}`)).toHaveTextContent(
      "Checking with the provider",
    );
    expect(within(row).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("button", { name: /retry|resend|send prompt/i })).toBeNull();
  });

  it("offers no retry on a failed prompt either (re-initiation is disabled in release 1)", async () => {
    const failed = operation({ operation: "PROMPT", state: "FAILED" });
    mocks.get.mockResolvedValue(okPage([failed]));
    renderPage();
    const row = await screen.findByTestId(`payment-operation-row-${failed.id}`);
    expect(within(row).getByTestId("payment-operation-state-FAILED")).toHaveTextContent("Failed");
    expect(within(row).queryByRole("button")).toBeNull();
  });

  it("shows the offline banner and does not call the backend while offline", async () => {
    mocks.online.isOnline = false;
    renderPage();
    expect(await screen.findByTestId("payment-operations-offline")).toHaveTextContent(
      /no payment operation can be started/i,
    );
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("shows an error alert carrying the correlation id from X-Request-Id", async () => {
    mocks.get.mockRejectedValue(apiError(500, "INTERNAL_SERVER_ERROR", "corr-75-3-abc"));
    renderPage();
    const alert = await screen.findByTestId("payment-operations-error");
    expect(alert).toHaveTextContent("Correlation id: corr-75-3-abc");
  });

  it("rejects a JSON-number amount rather than formatting it", async () => {
    const bad = { ...operation({ operation: "PROMPT" }), amount_minor: 50000 as unknown as string };
    mocks.get.mockResolvedValue(okPage([bad]));
    renderPage();
    expect(await screen.findByTestId("payment-operations-error")).toBeInTheDocument();
    expect(screen.queryByText("Mobile payment prompt")).toBeNull();
  });

  it("advances by keyset cursor and returns to the previous page", async () => {
    const first = operation({ operation: "PROMPT" });
    const second = operation({ operation: "PROMPT", state: "SUCCEEDED" });
    mocks.get
      .mockResolvedValueOnce(okPage([first], first.id))
      .mockResolvedValueOnce(okPage([second], null))
      .mockResolvedValue(okPage([first], first.id));
    renderPage();
    await screen.findByTestId(`payment-operation-row-${first.id}`);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await screen.findByTestId(`payment-operation-row-${second.id}`);
    expect(mocks.get).toHaveBeenLastCalledWith("/finance/operations", {
      params: { organization_id: ORG_ID, limit: 25, cursor: first.id },
    });
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    await waitFor(() => expect(screen.getByTestId(`payment-operation-row-${first.id}`)).toBeInTheDocument());
  });
});
