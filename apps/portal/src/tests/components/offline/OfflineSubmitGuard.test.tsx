import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Button } from "@mui/material";
import en from "@/i18n/languages/en/common.json";
import { OfflineSubmitGuard } from "@/components/offline/OfflineSubmitGuard";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], en);
      return typeof value === "string" ? value : key;
    },
  }),
}));

const OFFLINE_TEXT = "You are offline. This action needs a connection. Nothing is saved on this device.";

describe("FR-007 / US-27.2 OfflineSubmitGuard", () => {
  it("US-27.2 online: the wrapped submit control is enabled and has no offline explanation", () => {
    const onClick = vi.fn();
    render(
      <OfflineSubmitGuard online>
        <Button onClick={onClick}>Save</Button>
      </OfflineSubmitGuard>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByText(OFFLINE_TEXT)).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("US-27.2 offline: the control is disabled and described by a text explanation", () => {
    const onClick = vi.fn();
    render(
      <OfflineSubmitGuard online={false}>
        <Button onClick={onClick}>Save</Button>
      </OfflineSubmitGuard>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    const explanation = screen.getByText(OFFLINE_TEXT);
    expect(button.getAttribute("aria-describedby")).toBe(explanation.id);
    expect(explanation).toHaveAttribute("aria-live", "polite");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("FR-007 offline: an existing aria-describedby is kept alongside the explanation", () => {
    render(
      <OfflineSubmitGuard online={false}>
        <Button aria-describedby="form-hint">Save</Button>
      </OfflineSubmitGuard>,
    );
    const ids = screen.getByRole("button", { name: "Save" }).getAttribute("aria-describedby")?.split(" ");
    expect(ids?.[0]).toBe("form-hint");
    expect(ids?.[1]).toBe(screen.getByText(OFFLINE_TEXT).id);
  });

  it("US-27.2 reconnect re-enables the control without submitting anything", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <OfflineSubmitGuard online={false}>
        <Button onClick={onClick}>Save</Button>
      </OfflineSubmitGuard>,
    );
    rerender(
      <OfflineSubmitGuard online>
        <Button onClick={onClick}>Save</Button>
      </OfflineSubmitGuard>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("US-27.2 the caller's own disabled reason is preserved while online", () => {
    render(
      <OfflineSubmitGuard online disabled>
        <Button>Save</Button>
      </OfflineSubmitGuard>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("FR-007 render-function children receive the guard state", () => {
    render(
      <OfflineSubmitGuard online={false}>
        {({ disabled, describedBy }) => (
          <Button disabled={disabled} aria-describedby={describedBy}>
            Send
          </Button>
        )}
      </OfflineSubmitGuard>,
    );
    const button = screen.getByRole("button", { name: "Send" });
    expect(button).toBeDisabled();
    expect(button.getAttribute("aria-describedby")).toBe(screen.getByText(OFFLINE_TEXT).id);
  });
});
