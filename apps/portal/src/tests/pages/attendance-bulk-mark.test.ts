import { describe, it, expect } from "vitest";
import {
  applyBulkStatus,
  isAttendanceBulkMarkingApproved,
  unmarkedStudentIds,
} from "@/pages/attendance-bulk-mark";
import type { AttendanceDraft } from "@/pages/attendance-marking-guard";

const draft: AttendanceDraft = {
  s1: { status: "present", remarks: "left early" },
  s2: { status: "unmarked", remarks: "" },
};

describe("attendance bulk marking rules (BP-ATTENDANCE-BULK-001)", () => {
  it("fails closed: bulk marking is not approved by default", () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });

  it("counts a missing entry and an unmarked entry as unmarked, never a marked one", () => {
    expect(unmarkedStudentIds(draft, ["s1", "s2", "s3"])).toEqual(["s2", "s3"]);
  });

  it("applies a status only to unmarked learners and never overwrites a marked one", () => {
    const next = applyBulkStatus(draft, ["s1", "s2", "s3"], "absent");
    expect(next.s1).toEqual({ status: "present", remarks: "left early" });
    expect(next.s2).toEqual({ status: "absent", remarks: "" });
    expect(next.s3).toEqual({ status: "absent", remarks: "" });
  });

  it("returns a new draft and leaves the input untouched, so an undo snapshot stays intact", () => {
    const before = JSON.parse(JSON.stringify(draft));
    const next = applyBulkStatus(draft, ["s1", "s2"], "present");
    expect(draft).toEqual(before);
    expect(next).not.toBe(draft);
  });

  it("never defaults a learner to present", () => {
    const next = applyBulkStatus({}, ["s1"], "absent");
    expect(next.s1.status).toBe("absent");
    expect(Object.values(next).some((entry) => entry.status === "present")).toBe(false);
  });
});
