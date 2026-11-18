/**
 * US-75.4 — Card tokenization is its own operation (portal view).
 * Tokenization is shown read-only with no amount; BrightPath renders no card
 * field anywhere (provider-hosted entry only); loading and empty states are
 * explicit; money is formatted exactly per currency and never totalled.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ get: vi.fn(), online: { isOnline: true } }));

vi.mock("@/lib/api/backend-api-client", () => ({ backendApi: { get: mocks.get } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => "11111111-1111-4111-8111-111111111111" }),
}));
vi.mock("@/hooks/useOffline", () => ({ useNetworkStatus: () => mocks.online }));

import { okPage, operation, renderPage } from "./payment-operations.test-helpers";
import { formatOperationAmount, minorUnitsToMajorText } from "./payment-operations-money";

const CARD_CANARY = "4111111111111111";

describe("US-75.4 card tokenization in the payment-operations view", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.online.isOnline = true;
  });
  afterEach(() => vi.clearAllMocks());

  it("shows a tokenization with no amount and renders no card or text field", async () => {
    const token = operation({ operation: "TOKENIZE", state: "SUCCEEDED", amount_minor: null, currency: null });
    mocks.get.mockResolvedValue(okPage([token]));
    const { container } = renderPage();
    const row = await screen.findByTestId(`payment-operation-row-${token.id}`);
    expect(within(row).getByText("Card tokenization")).toBeInTheDocument();
    expect(within(row).getByText("No amount")).toBeInTheDocument();
    expect(within(row).getByTestId("payment-operation-state-SUCCEEDED")).toHaveTextContent("Succeeded");
    expect(container.querySelectorAll("input, textarea, select, iframe")).toHaveLength(0);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /card|tokeni[sz]e|add/i })).toBeNull();
  });

  it("never shows a card number even if a provider reference echoes one", async () => {
    const token = operation({ operation: "TOKENIZE", amount_minor: null, currency: null, provider_reference: CARD_CANARY });
    mocks.get.mockResolvedValue(okPage([token]));
    renderPage();
    await screen.findByText("Card tokenization");
    expect(document.body.textContent).not.toContain(CARD_CANARY);
  });

  it("shows the loading skeleton until the page arrives", async () => {
    mocks.get.mockReturnValue(new Promise(() => undefined));
    renderPage();
    expect(await screen.findByTestId("payment-operations-loading")).toHaveAttribute("aria-busy", "true");
  });

  it("shows the empty state when the school has no operations", async () => {
    mocks.get.mockResolvedValue(okPage([]));
    renderPage();
    expect(await screen.findByTestId("payment-operations-empty")).toHaveTextContent("No payment operations yet");
  });

  it("formats each currency exactly from minor units and never totals across currencies", async () => {
    const kes = operation({ operation: "MANDATE", amount_minor: "123456789012345678", currency: "KES" });
    const ugx = operation({ operation: "PAYOUT", amount_minor: "150000", currency: "UGX" });
    mocks.get.mockResolvedValue(okPage([kes, ugx]));
    renderPage();
    expect(await screen.findByText("KSh 1,234,567,890,123,456.78 KES")).toBeInTheDocument();
    expect(screen.getByText("USh 150,000 UGX")).toBeInTheDocument();
    expect(screen.queryByText(/total/i)).toBeNull();
  });

  it("keeps money exact on strings for every exponent", () => {
    expect(minorUnitsToMajorText("5", 2)).toBe("0.05");
    expect(minorUnitsToMajorText("1000", 3)).toBe("1.000");
    expect(minorUnitsToMajorText("1.5", 2)).toBeNull();
    expect(formatOperationAmount("150000", "XYZ1")).toBe("Amount unavailable");
    expect(formatOperationAmount("150000", null)).toBe("Amount unavailable");
  });
});
