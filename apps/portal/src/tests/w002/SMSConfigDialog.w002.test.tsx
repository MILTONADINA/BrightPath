import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }: any) => (open ? <div>{children}</div> : null),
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

describe("W002 tenant SMS configuration contract", () => {
  it("regression: never reports disconnected tenant controls as configurable", () => {
    render(<SMSConfigDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/do not yet control outbound messages/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save configuration/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /test connection/i })).not.toBeInTheDocument();
  });

  it("preservation: the administrator can close the truthful status dialog", () => {
    const onOpenChange = vi.fn();
    render(<SMSConfigDialog open onOpenChange={onOpenChange} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
