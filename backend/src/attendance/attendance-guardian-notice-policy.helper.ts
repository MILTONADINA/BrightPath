/**
 * BP-ATTENDANCE-CAPTURE-001 (FR-002): selecting absent MUST create no unapproved
 * guardian message, and a missing or UNMARKED mark MUST never trigger one.
 *
 * No approved source exists for a guardian absence notice: the specification
 * names none, and LB-08 leaves guardian messaging (template, consent, channel,
 * timing and the delivery provider) undecided. Fail closed: every school is
 * refused until the owner approves a source. Do not add an enabling switch the
 * specification does not name; a future enablement must also prove it never
 * fires for UNMARKED or missing learners.
 */
export function isAttendanceGuardianAbsenceNoticeApproved(): boolean {
  return false;
}
