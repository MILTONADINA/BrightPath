import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ButtonHTMLAttributes } from "react";

const notificationApi = vi.hoisted(() => ({
  fetch: vi.fn(),
  save: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    profile: { id: "u1", tenant_id: "t1" },
    user: { id: "u1" },
  }),
}));

vi.mock("@/lib/api/notifications", () => ({
  fetchNotificationPreferences: (...args: unknown[]) => notificationApi.fetch(...args),
  saveNotificationPreferences: (...args: unknown[]) => notificationApi.save(...args),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, sx: _sx, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { sx?: unknown }) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock("@/components/settings/NotificationChannelCard", () => ({
  NotificationChannelCard: ({ title, items }: {
    title: string;
    items: Array<{ key: string; label: string; checked: boolean; onChange: (checked: boolean) => void }>;
  }) => (
    <fieldset>
      <legend>{title}</legend>
      {items.map((item) => (
        <label key={item.key}>
          {item.label}
          <input
            type="checkbox"
            checked={item.checked}
            onChange={(event) => item.onChange(event.target.checked)}
          />
        </label>
      ))}
    </fieldset>
  ),
}));

import { NotificationSettings } from "@/components/settings/NotificationSettings";

const storedPreferences = {
  email: true,
  sms: false,
  whatsapp: false,
  push: true,
  categories: {
    grades: true,
    fees: false,
    attendance: true,
    announcements: false,
  },
};

function renderSettings() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <NotificationSettings />
    </QueryClientProvider>,
  );
}

describe("NotificationSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationApi.fetch.mockResolvedValue(storedPreferences);
    notificationApi.save.mockResolvedValue(undefined);
  });

  it("hydrates every switch from the persisted row, including an SMS opt-out", async () => {
    renderSettings();

    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Email" })).toBeChecked());
    expect(screen.getByRole("checkbox", { name: "SMS" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Fee Reminders" })).not.toBeChecked();
    expect(screen.queryByText("School Events")).not.toBeInTheDocument();
  });

  it("preserves untouched opt-outs when a different preference changes", async () => {
    renderSettings();
    const email = await screen.findByRole("checkbox", { name: "Email" });
    await waitFor(() => expect(email).toBeChecked());

    fireEvent.click(email);
    fireEvent.click(screen.getByRole("button", { name: "Save Notification Settings" }));

    await waitFor(() =>
      expect(notificationApi.save).toHaveBeenCalledWith({
        email_enabled: false,
        sms_enabled: false,
        whatsapp_enabled: false,
        push_enabled: true,
        grade_notifications: true,
        attendance_notifications: true,
        fee_notifications: false,
        announcement_notifications: false,
      }),
    );
  });

  it("fails closed when the stored preferences cannot be read", async () => {
    notificationApi.fetch.mockRejectedValue(new Error("offline"));
    renderSettings();

    const warning = await screen.findByTestId("notification-preferences-unread");
    await waitFor(() => expect(warning).toHaveTextContent(/could not be loaded/i));
    expect(screen.getByRole("button", { name: "Save Notification Settings" })).toBeDisabled();
    expect(notificationApi.save).not.toHaveBeenCalled();
  });
});
