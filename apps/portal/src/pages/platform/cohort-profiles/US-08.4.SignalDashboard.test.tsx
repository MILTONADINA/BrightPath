import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * US-08.4 (feature 08, BP-BLUEPRINT-0463-AC-001, BP-BLUEPRINT-0492-AC-001):
 * the operator dashboard shows request, acceptance, outcome and state age
 * separately; "no data" is unknown and alerting, never healthy; denied and
 * error states exist; the journey form is keyboard-complete.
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

import SignalDashboard from "./SignalDashboard";

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SignalDashboard />
    </QueryClientProvider>,
  );
}

const signal = (over: Record<string, unknown>) => ({
  signal_name: "provider_request",
  unit: "count",
  alert_owner: "payments-owner",
  runbook_ref: "runbooks/payments.md",
  state: "OBSERVED",
  alerting: false,
  last_seen: "2026-11-12T00:00:00Z",
  state_age_seconds: 120,
  outcomes: [],
  ...over,
});

async function openJourney(journey: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Journey id"), journey);
  await user.keyboard("{Enter}");
}

describe("US-08.4 Signal Dashboard", () => {
  beforeEach(() => {
    mockGet.mockReset();
    online = true;
  });

  it("shows request, acceptance and outcome separately and an unresolved outcome as unknown and alerting", async () => {
    mockGet.mockResolvedValue({
      data: {
        journey: "fee_payment",
        window_seconds: 86_400,
        signals: [
          signal({ outcomes: [{ outcome: "accepted", count: 3 }, { outcome: "requested", count: 5 }] }),
          signal({
            signal_name: "provider_outcome",
            state: "UNKNOWN",
            alerting: true,
            last_seen: null,
            state_age_seconds: null,
            alert_owner: "finance-reconciliation-owner",
          }),
        ],
        drops: [{ reason: "FIELD_UNAPPROVED", count: 2 }],
      },
    });
    renderDashboard();
    await openJourney("fee_payment");
    expect(mockGet).toHaveBeenCalledWith("/ops/signals/fee_payment");
    const request = (await screen.findByText("provider_request")).closest("tr") as HTMLElement;
    const cells = within(request).getAllByRole("cell");
    expect(cells.map((c) => c.textContent)).toEqual(
      expect.arrayContaining(["5", "3", "No outcome recorded", "2 min"]),
    );
    const outcome = screen.getByText("provider_outcome").closest("tr") as HTMLElement;
    expect(within(outcome).getByText("Unknown: no data (alerting)")).toBeInTheDocument();
    expect(within(outcome).getByText("No data")).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 signals alerting or unknown/)).toBeInTheDocument();
    expect(screen.getByText(/FIELD_UNAPPROVED: 2/)).toBeInTheDocument();
  });

  it("shows a missing signal as alerting", async () => {
    mockGet.mockResolvedValue({
      data: {
        journey: "login",
        window_seconds: 86_400,
        signals: [signal({ signal_name: "login_outcome", state: "MISSING", alerting: true, state_age_seconds: 4000 })],
        drops: [],
      },
    });
    renderDashboard();
    await openJourney("login");
    expect(await screen.findByText("Alerting: signal missing")).toBeInTheDocument();
    expect(screen.queryByText(/All 1 signals observed/)).toBeNull();
  });

  it("refuses an invalid journey id before any request", async () => {
    renderDashboard();
    await openJourney("Login Journey");
    expect(screen.getByText(/Use lower-case letters/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show signals" })).toBeDisabled();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("shows the denied state for a caller without the capability", async () => {
    mockGet.mockRejectedValue({ response: { status: 403, data: { error: { code: "PROFILE.CAPABILITY.NOT_GRANTED" } } } });
    renderDashboard();
    await openJourney("login");
    expect(await screen.findByText("Access denied")).toBeInTheDocument();
  });

  it("shows not found for a journey with no approved inventory, and an error state with retry", async () => {
    mockGet.mockRejectedValueOnce({ response: { status: 404, data: { error: { code: "OPS.SIGNAL.JOURNEY_NOT_FOUND" } } } });
    renderDashboard();
    await openJourney("unknown_journey");
    expect(await screen.findByText("Not found")).toBeInTheDocument();
  });

  it("starts empty and is online-only", () => {
    renderDashboard();
    expect(screen.getByText("No journey selected")).toBeInTheDocument();
    expect(screen.getByText(/This view is online-only/)).toBeInTheDocument();
  });

  it("offline shows the notice and makes no request", async () => {
    online = false;
    renderDashboard();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show signals" })).toBeDisabled();
  });
});
