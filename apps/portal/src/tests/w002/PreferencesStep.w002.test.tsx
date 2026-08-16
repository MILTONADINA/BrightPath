import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  notifications: vi.fn(),
  accessibility: vi.fn(),
  toast: vi.fn(),
  onNext: vi.fn(),
}));

vi.mock("@/lib/api/notifications", () => ({ updateNotificationPreferences: mocks.notifications }));
vi.mock("@/lib/api/analytics", () => ({ upsertAccessibilityPreferences: mocks.accessibility }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: mocks.toast }) }));

import { PreferencesStep } from "@/components/onboarding/steps/user/PreferencesStep";

describe("W002 onboarding preferences", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove("reduced-motion");
    mocks.notifications.mockResolvedValue(undefined);
    mocks.accessibility.mockResolvedValue({ reduce_motion: false });
  });

  it("persists and immediately applies reduced motion before reporting success", async () => {
    render(<PreferencesStep onNext={mocks.onNext} />);
    fireEvent.click(screen.getByRole("switch", { name: "Reduced Motion" }));
    fireEvent.click(screen.getByRole("button", { name: "Save & Continue" }));

    await waitFor(() => expect(mocks.accessibility).toHaveBeenCalledWith({ reduce_motion: true }));
    expect(JSON.parse(localStorage.getItem("accessibility-preferences") ?? "{}")).toEqual(
      expect.objectContaining({ reduce_motion: true }),
    );
    expect(document.documentElement).toHaveClass("reduced-motion");
    expect(mocks.notifications).toHaveBeenCalledTimes(1);
    expect(mocks.onNext).toHaveBeenCalledTimes(1);
  });

  it("preserves the disabled reduced-motion choice and no longer offers unsupported quiet hours", async () => {
    document.documentElement.classList.add("reduced-motion");
    render(<PreferencesStep onNext={mocks.onNext} />);
    expect(screen.queryByRole("switch", { name: "Quiet Hours" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save & Continue" }));

    await waitFor(() => expect(mocks.accessibility).toHaveBeenCalledWith({ reduce_motion: false }));
    expect(document.documentElement).not.toHaveClass("reduced-motion");
    expect(mocks.onNext).toHaveBeenCalledTimes(1);
  });

  it("does not advance or report success when accessibility persistence rejects", async () => {
    mocks.accessibility.mockRejectedValue(new Error("W002-ACCESSIBILITY-OUTAGE"));
    render(<PreferencesStep onNext={mocks.onNext} />);
    fireEvent.click(screen.getByRole("button", { name: "Save & Continue" }));

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: "Error",
      variant: "destructive",
    })));
    expect(mocks.onNext).not.toHaveBeenCalled();
  });
});
