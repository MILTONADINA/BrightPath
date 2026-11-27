// Row FR-003 (BP-ATTENDANCE-BULK-001): bulk marking is only available if the
// school separately approved it. No approved source exists, so the control is
// absent and no "Mark All" affordance is rendered.
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MarkAttendanceBulkControl } from "@/pages/MarkAttendanceBulkControl";
import { isAttendanceBulkMarkingApproved } from "@/pages/attendance-bulk-mark";
import { attendanceTour } from "@/tours/attendanceTour";

describe("FR-003 attendance bulk (portal)", () => {
  it("is not approved for any school", () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });

  it("renders no control when disabled", () => {
    const { container, queryByRole } = render(
      <MarkAttendanceBulkControl
        approved={isAttendanceBulkMarkingApproved()}
        unmarkedCount={5}
        undoAvailable={false}
        reviewPending={false}
        onConfirm={vi.fn()}
        onUndo={vi.fn()}
        onConfirmReview={vi.fn()}
      />,
    );
    expect(container.textContent).toBe("");
    expect(queryByRole("button")).toBeNull();
  });

  it("the attendance tour no longer advertises Mark All Present", () => {
    const copy = attendanceTour.steps.map((s) => s.description).join(" ");
    expect(copy).not.toMatch(/Mark All/i);
  });
});
