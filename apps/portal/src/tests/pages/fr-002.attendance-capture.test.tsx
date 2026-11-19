// Row FR-002 (BP-ATTENDANCE-CAPTURE-001): every learner starts unmarked; scroll
// or focus marks nothing; every enabled status plus "Not marked" is offered; the
// commit carries intent, roster and policy versions; an unconfigured policy is
// shown honestly with no fallback to the legacy save path.
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { AttendanceTable } from "@/pages/MarkAttendanceTable";
import {
  buildConfiguredCommit,
  draftFromRoster,
  submitConfiguredAttendance,
} from "@/pages/attendance-configured-submit";

const roster = [
  { learner_id: "l1", status: "UNMARKED" as const },
  { learner_id: "l2", status: "UNMARKED" as const },
];
const enrollments = [
  { student_id: "l1", students: { admission_number: "A1", profiles: { full_name: "Ama Mensah" } } },
  { student_id: "l2", students: { admission_number: "A2", profiles: { full_name: "Kofi Boateng" } } },
];
const configured = {
  session: { id: "s1", roster_version: 3, policy_version_id: "p1" },
  roster,
  enabledStatuses: ["unmarked", "present", "absent"] as const,
};
const { session } = configured;

describe("FR-002 attendance capture (portal)", () => {
  it("starts every learner unmarked from the server roster", () => {
    const draft = draftFromRoster(roster);
    expect(Object.values(draft).map((e) => e.status)).toEqual(["unmarked", "unmarked"]);
  });

  it("marks nothing on scroll or focus", () => {
    const onStatusChange = vi.fn();
    const { container } = render(
      <AttendanceTable
        enrollments={enrollments}
        attendance={draftFromRoster(roster)}
        onStatusChange={onStatusChange}
        onRemarksChange={vi.fn()}
        enabledStatuses={configured.enabledStatuses}
      />,
    );
    fireEvent.scroll(container);
    for (const trigger of screen.getAllByRole("button")) {
      fireEvent.focus(trigger);
      fireEvent.blur(trigger);
    }
    expect(onStatusChange).not.toHaveBeenCalled();
  });

  it("offers only enabled statuses plus the revert to Not marked, with accessible labels", () => {
    render(
      <AttendanceTable
        enrollments={enrollments}
        attendance={draftFromRoster(configured.roster)}
        onStatusChange={vi.fn()}
        onRemarksChange={vi.fn()}
        enabledStatuses={configured.enabledStatuses}
      />,
    );
    const groups = screen.getAllByRole("group", { name: /Attendance for/ });
    expect(groups).toHaveLength(2);
    for (const group of groups) {
      const options = within(group).getAllByRole("button");
      expect(options.map((button) => button.getAttribute("data-attendance-status")))
        .toEqual(["unmarked", "present", "absent"]);
      expect(options[0]).toHaveAttribute("aria-pressed", "true");
    }
    expect(within(screen.getByRole("group", { name: "Attendance for Ama Mensah" }))
      .getByRole("button", { name: "Not marked: Ama Mensah" })).toBeInTheDocument();
  });

  it("lets the teacher deliberately mark and revert a learner before commit", () => {
    function Register() {
      const [draft, setDraft] = useState(draftFromRoster(configured.roster));
      return <AttendanceTable enrollments={enrollments} attendance={draft}
        enabledStatuses={configured.enabledStatuses} onRemarksChange={vi.fn()}
        onStatusChange={(id, status) => setDraft({ ...draft, [id]: { ...draft[id], status } })} />;
    }
    render(<Register />);
    const present = screen.getByRole("button", { name: "Present: Ama Mensah" });
    const unmarked = screen.getByRole("button", { name: "Not marked: Ama Mensah" });
    fireEvent.click(present);
    expect(present).toHaveAttribute("aria-pressed", "true");
    expect(unmarked).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(unmarked);
    expect(unmarked).toHaveAttribute("aria-pressed", "true");
    expect(present).toHaveAttribute("aria-pressed", "false");
  });

  it("refuses an incomplete commit and carries intent, roster and policy versions when complete", () => {
    const partial = { l1: { status: "present" as const, remarks: "" }, l2: { status: "unmarked" as const, remarks: "" } };
    expect(buildConfiguredCommit(partial, roster, session, "i1")).toEqual({ ok: false, reason: "incomplete" });
    const full = { ...partial, l2: { status: "absent" as const, remarks: "" } };
    expect(buildConfiguredCommit(full, roster, session, "i1")).toEqual({
      ok: true,
      input: {
        intent_id: "i1",
        base_roster_version: 3,
        policy_version_id: "p1",
        marks: [
          { learner_id: "l1", status: "PRESENT" },
          { learner_id: "l2", status: "ABSENT" },
        ],
      },
    });
  });

  it("shows ATTENDANCE_POLICY_NOT_CONFIGURED honestly and calls no other path", async () => {
    const deps = {
      commit: vi.fn().mockRejectedValue({ response: { data: { error: { code: "ATTENDANCE_POLICY_NOT_CONFIGURED" } } } }),
      fetchSession: vi.fn(),
      fetchRoster: vi.fn(),
    };
    const outcome = await submitConfiguredAttendance(deps, "s1", {
      intent_id: "i1",
      base_roster_version: 3,
      policy_version_id: "p1",
      marks: [{ learner_id: "l1", status: "PRESENT" }],
    });
    expect(outcome).toMatchObject({ kind: "refused", code: "ATTENDANCE_POLICY_NOT_CONFIGURED" });
    expect(deps.fetchSession).not.toHaveBeenCalled();
    expect(deps.fetchRoster).not.toHaveBeenCalled();
  });
});
