// Row US-01.2 (BP-ATTENDANCE-CAPTURE-001): a stale roster is a typed conflict
// that keeps both the local draft and the server version; resolving never marks
// a new learner, and a retried save of the same marks reuses its intent.
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  draftDigest,
  resolveRosterConflict,
  rosterConflictData,
  submitConfiguredAttendance,
} from "@/pages/attendance-configured-submit";
import { MarkAttendanceConfiguredNotice } from "@/pages/MarkAttendanceConfiguredNotice";

const local = {
  l1: { status: "present" as const, remarks: "" },
  l2: { status: "absent" as const, remarks: "late bus" },
};
const serverRoster = [
  { learner_id: "l1", status: "ABSENT" as const },
  { learner_id: "l2", status: "UNMARKED" as const },
  { learner_id: "l3", status: "UNMARKED" as const },
];

describe("US-01.2 deliberate capture (portal)", () => {
  it("returns a typed roster conflict with the fresh server session and roster", async () => {
    const deps = {
      commit: vi.fn().mockRejectedValue({ response: { data: { error: { code: "ATTENDANCE_ROSTER_CONFLICT" } } } }),
      fetchSession: vi.fn().mockResolvedValue({ id: "s1", roster_version: 4, policy_version_id: "p1" }),
      fetchRoster: vi.fn().mockResolvedValue(serverRoster),
    };
    const outcome = await submitConfiguredAttendance(deps, "s1", {
      intent_id: "i1",
      base_roster_version: 3,
      policy_version_id: "p1",
      marks: [{ learner_id: "l1", status: "PRESENT" }],
    });
    expect(outcome).toMatchObject({ kind: "roster_conflict", roster: serverRoster });
  });

  it("keeps both versions for the conflict dialog", () => {
    const data = rosterConflictData(local, serverRoster);
    expect(data.local.find((r) => r.student_id === "l1")?.status).toBe("present");
    expect(data.server.find((r) => r.student_id === "l1")?.status).toBe("absent");
    expect(data.server.find((r) => r.student_id === "l3")?.status).toBe("unmarked");
  });

  it("keep-mine reapplies local marks onto the new roster and leaves new learners unmarked", () => {
    const next = resolveRosterConflict("keep-mine", local, serverRoster);
    expect(next).toEqual({
      l1: { status: "present", remarks: "" },
      l2: { status: "absent", remarks: "late bus" },
      l3: { status: "unmarked", remarks: "" },
    });
  });

  it("keep-server takes the server version without inventing marks", () => {
    const next = resolveRosterConflict("keep-server", local, serverRoster);
    expect(next.l1.status).toBe("absent");
    expect(next.l2.status).toBe("unmarked");
    expect(next.l3.status).toBe("unmarked");
  });

  it("fingerprints the same marks identically so a retry reuses its intent", () => {
    expect(draftDigest(local, serverRoster)).toBe(draftDigest({ ...local }, serverRoster));
    expect(draftDigest(local, serverRoster)).not.toBe(
      draftDigest({ ...local, l1: { status: "absent", remarks: "" } }, serverRoster),
    );
  });

  it("tells the teacher plainly when no attendance policy is published", () => {
    render(<MarkAttendanceConfiguredNotice state="policy_not_configured" rosterMismatch={false} />);
    expect(screen.getByText(/has not published an attendance policy/)).toBeTruthy();
  });
});
