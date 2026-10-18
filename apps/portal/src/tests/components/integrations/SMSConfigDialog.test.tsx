import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <footer>{children}</footer>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/ui/alert", () => ({
  Alert: ({ children }: any) => <section>{children}</section>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { SMSConfigDialog } from "@/components/integrations/SMSConfigDialog";

describe("SMSConfigDialog", () => {
  it("renders nothing while closed", () => {
    const { container } = render(<SMSConfigDialog open={false} onOpenChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("explains that tenant settings do not control delivery", () => {
    render(<SMSConfigDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("SMS Gateway Configuration")).toBeInTheDocument();
    expect(screen.getByText(/Tenant-managed SMS delivery is unavailable/)).toBeInTheDocument();
  });

  it("does not offer disconnected provider, enablement, save, or test controls", () => {
    render(<SMSConfigDialog open onOpenChange={vi.fn()} />);
    expect(screen.queryByText("Twilio")).not.toBeInTheDocument();
    expect(screen.queryByText("Enable SMS")).not.toBeInTheDocument();
    expect(screen.queryByText("Save Configuration")).not.toBeInTheDocument();
    expect(screen.queryByText("Test Connection")).not.toBeInTheDocument();
  });

  it("preserves a dismiss action", () => {
    const onOpenChange = vi.fn();
    render(<SMSConfigDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
