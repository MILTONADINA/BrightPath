import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchNotifications: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "W002-USER" } }),
}));

vi.mock("@/lib/api/notifications", () => ({
  fetchNotifications: mocks.fetchNotifications,
}));

vi.mock("@/components/communication/CommunicationDialog", () => ({
  CreateCommunicationDialog: () => null,
}));

vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, message, retry }: { title: string; message: string; retry?: () => void }) => (
    <section aria-label="query error">
      <h2>{title}</h2>
      <p>{message}</p>
      {retry && <button onClick={retry}>Retry W002</button>}
    </section>
  ),
}));

import { NotificationsPanel } from "@/components/NotificationsPanel";

function renderPanel() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationsPanel />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("W002 NotificationsPanel query states", () => {
  beforeEach(() => mocks.fetchNotifications.mockReset());

  it("renders a rejected read as retryable error, never as legitimate emptiness", async () => {
    mocks.fetchNotifications
      .mockRejectedValueOnce(new Error("W002-NOTIFICATION-OUTAGE"))
      .mockResolvedValueOnce([]);

    renderPanel();

    expect(await screen.findByText("Notifications unavailable")).toBeInTheDocument();
    expect(screen.queryByText("No notifications yet")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry W002" }));
    await waitFor(() => expect(mocks.fetchNotifications).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
  });

  it("preserves the genuine-empty state after a successful empty response", async () => {
    mocks.fetchNotifications.mockResolvedValue([]);

    renderPanel();

    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "query error" })).not.toBeInTheDocument();
  });
});
