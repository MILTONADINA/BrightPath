/**
 * Display rules shared by the HR leave pages.
 *
 * A manager is not sent the free-text `reason` (only the requester and the
 * designated decider are); every non-requester view falls back to the
 * category. `partially_approved` is a decided state (fewer days than asked),
 * so it counts with the approved requests and offers no approve/reject action.
 */
export function leaveReasonText(r: { reason?: string | null; reason_category?: string | null }): string {
  return r.reason || r.reason_category || "-";
}

export function isLeaveApproved(status: string): boolean {
  return status === "approved" || status === "partially_approved";
}
