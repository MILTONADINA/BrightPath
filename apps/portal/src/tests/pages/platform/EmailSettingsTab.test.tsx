import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { EmailSettingsTab, type EmailSettings } from "@/pages/platform/EmailSettingsTab";

const blankSettings: EmailSettings = {
  smtp_host: "",
  smtp_port: 587,
  smtp_user: "",
  smtp_password: "",
};

describe("EmailSettingsTab", () => {
  it("exposes a transient probe, not a false production configuration editor", () => {
    render(
      <EmailSettingsTab
        settings={blankSettings}
        onSettingsChange={vi.fn()}
        onTestEmail={vi.fn()}
        testingEmail={false}
      />,
    );

    expect(screen.getByTestId("email-probe-not-configuration")).toHaveTextContent(
      /not saved/i,
    );
    expect(screen.queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/enabled/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/from email/i)).not.toBeInTheDocument();
  });

  it("enables the real connection probe only when its required inputs are present", () => {
    const onTestEmail = vi.fn();
    render(
      <EmailSettingsTab
        settings={{
          ...blankSettings,
          smtp_host: "smtp.example.com",
          smtp_user: "probe-user",
          smtp_password: "secret",
        }}
        onSettingsChange={vi.fn()}
        onTestEmail={onTestEmail}
        testingEmail={false}
      />,
    );

    const button = screen.getByRole("button", { name: "Test SMTP connection" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onTestEmail).toHaveBeenCalledTimes(1);
  });

  it("keeps the probe disabled for incomplete or in-flight input", () => {
    const { rerender } = render(
      <EmailSettingsTab
        settings={blankSettings}
        onSettingsChange={vi.fn()}
        onTestEmail={vi.fn()}
        testingEmail={false}
      />,
    );
    expect(screen.getByRole("button", { name: "Test SMTP connection" })).toBeDisabled();

    rerender(
      <EmailSettingsTab
        settings={{ ...blankSettings, smtp_host: "smtp.example.com", smtp_user: "user" }}
        onSettingsChange={vi.fn()}
        onTestEmail={vi.fn()}
        testingEmail
      />,
    );
    expect(screen.getByRole("button", { name: "Test SMTP connection" })).toBeDisabled();
  });

  it("threads edited probe values back to the owner component", () => {
    const onSettingsChange = vi.fn();
    render(
      <EmailSettingsTab
        settings={blankSettings}
        onSettingsChange={onSettingsChange}
        onTestEmail={vi.fn()}
        testingEmail={false}
      />,
    );

    fireEvent.change(screen.getByLabelText("SMTP host"), {
      target: { value: "smtp.africa.example" },
    });
    expect(onSettingsChange).toHaveBeenCalledWith({
      ...blankSettings,
      smtp_host: "smtp.africa.example",
    });
  });
});
