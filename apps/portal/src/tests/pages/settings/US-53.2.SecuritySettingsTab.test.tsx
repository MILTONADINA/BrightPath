import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { SecuritySettingsTab } from "@/pages/settings/SecuritySettingsTab";

/** Feature 53 US-53.2: the session-settings form shows typed inline errors. */
describe("US-53.2 session settings inline typed errors", () => {
  const base = {
    mergedSettings: {
      idle_timeout_minutes: 30,
      absolute_timeout_hours: 24,
      remember_me_days: 30,
      max_concurrent_sessions: 5,
    },
    localSettings: { max_concurrent_sessions: 99 },
    setLocalSettings: vi.fn(),
    handleSaveSettings: vi.fn(),
    isSaving: false,
    sessionPolicyEnforced: true,
  };

  it("US-53.2 announces the field error and focuses the first invalid field", () => {
    render(
      <SecuritySettingsTab
        {...base}
        fieldErrors={{ max_concurrent_sessions: "Enter a value in the allowed format and range." }}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Enter a value in the allowed format and range.");
    expect(alert.id).toBe("max_concurrent_sessions-error");
    const field = document.querySelector('[data-field="max_concurrent_sessions"]');
    expect(field?.getAttribute("aria-describedby")).toBe("max_concurrent_sessions-error");
    expect(document.activeElement).toBe(field);
  });

  it("US-53.2 renders no error region when the failure has no field paths", () => {
    render(<SecuritySettingsTab {...base} fieldErrors={{}} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
