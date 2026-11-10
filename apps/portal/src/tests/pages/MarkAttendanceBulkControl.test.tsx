import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MarkAttendanceBulkControl } from "@/pages/MarkAttendanceBulkControl";

const base = {
  approved: true,
  unmarkedCount: 3,
  undoAvailable: false,
  reviewPending: false,
  onConfirm: vi.fn(),
  onUndo: vi.fn(),
  onConfirmReview: vi.fn(),
};

describe("MarkAttendanceBulkControl (BP-ATTENDANCE-BULK-001)", () => {
  it("renders nothing when the school has not approved bulk marking", () => {
    const { container, queryByText, queryByRole } = render(
      <MarkAttendanceBulkControl {...base} approved={false} />,
    );
    expect(container.textContent).toBe("");
    expect(queryByText(/unmarked learners/)).toBeNull();
    expect(queryByRole("button", { name: /Mark All/i })).toBeNull();
  });

  it("announces the exact scope of the bulk action before anything changes", () => {
    render(<MarkAttendanceBulkControl {...base} />);
    expect(
      screen.getByRole("button", { name: "Mark the 3 unmarked learners present" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Mark the 3 unmarked learners absent" }),
    ).toBeTruthy();
  });

  it("always requires confirmation, even for a small roster, and applies only after confirming", () => {
    const onConfirm = vi.fn();
    render(<MarkAttendanceBulkControl {...base} unmarkedCount={2} onConfirm={onConfirm} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Mark the 2 unmarked learners present" }),
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(/Mark the 2 unmarked learners present\?/)).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm bulk mark" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith("present");
  });

  it("applies nothing when the confirmation is cancelled", () => {
    const onConfirm = vi.fn();
    render(<MarkAttendanceBulkControl {...base} onConfirm={onConfirm} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Mark the 3 unmarked learners absent" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("disables the bulk actions when no learner is unmarked", () => {
    render(<MarkAttendanceBulkControl {...base} unmarkedCount={0} />);
    const button = screen.getByRole("button", {
      name: "Mark the 0 unmarked learners present",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("offers undo while a bulk change is pending", () => {
    const onUndo = vi.fn();
    render(<MarkAttendanceBulkControl {...base} undoAvailable onUndo={onUndo} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo bulk mark" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("holds the register until the bulk-marked learners are reviewed", () => {
    const onConfirmReview = vi.fn();
    render(
      <MarkAttendanceBulkControl {...base} reviewPending onConfirmReview={onConfirmReview} />,
    );
    expect(screen.getByText(/Bulk-marked learners need review before you save/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm review" }));
    expect(onConfirmReview).toHaveBeenCalledTimes(1);
  });
});
