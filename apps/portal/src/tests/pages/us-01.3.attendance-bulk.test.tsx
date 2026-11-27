// Row US-01.3 (BP-ATTENDANCE-BULK-001): when a bulk status is applied it only
// touches the remaining unmarked learners, already marked entries are excluded,
// and the pre-bulk snapshot restores the draft exactly (undo before commit).
import { describe, it, expect } from "vitest";
import { applyBulkStatus, unmarkedStudentIds } from "@/pages/attendance-bulk-mark";
import type { AttendanceDraft } from "@/pages/attendance-marking-guard";

const ids = ["l1", "l2", "l3"];
const draft: AttendanceDraft = {
  l1: { status: "absent", remarks: "sick" },
  l2: { status: "unmarked", remarks: "" },
  l3: { status: "unmarked", remarks: "note" },
};

describe("US-01.3 approved bulk (portal)", () => {
  it("applies the named status only to unmarked learners and excludes marked ones", () => {
    const next = applyBulkStatus(draft, ids, "present");
    expect(next.l1).toEqual({ status: "absent", remarks: "sick" });
    expect(next.l2.status).toBe("present");
    expect(next.l3).toEqual({ status: "present", remarks: "note" });
  });

  it("is undoable from the snapshot: the input draft is not mutated", () => {
    const snapshot = draft;
    applyBulkStatus(draft, ids, "present");
    expect(snapshot.l2.status).toBe("unmarked");
    expect(unmarkedStudentIds(snapshot, ids)).toEqual(["l2", "l3"]);
  });

  it("never defaults anyone present without a bulk action", () => {
    expect(unmarkedStudentIds(draft, ids)).toEqual(["l2", "l3"]);
  });
});
