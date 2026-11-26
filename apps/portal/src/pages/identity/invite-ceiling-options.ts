/**
 * BP-INVITATION-ISSUE-001 access picker (US-21.2). The options are the closed
 * OWNER-GRANT-001 delegation of a school administrator, projected from
 * backend/src/auth/role-grants/first-school-role.catalogue.ts: ROLE_GRANTORS
 * lets a school administrator grant exactly teacher, finance_preparer and
 * finance_approver, and roleFromCeilingRef reads an invitation ceiling as
 * `ceiling:<role>`. The same closed projection drives the grant dialog
 * (role-grants/grant-role-options.ts). Presentation only: the backend
 * re-evaluates the inviter's live ceiling at issue and again at acceptance
 * (withinInviterCeiling, role-grant-invitation.ports.ts) and refuses anything
 * above it.
 */
import { ROLE_OPERATIONS } from "@/pages/admin/role-grants/grant-role-options";
import type { InviteOption } from "@/components/identity/InviteStaffForm";

const ROLE_LABELS: Readonly<Record<string, string>> = {
  teacher: "Teacher",
  finance_preparer: "Finance preparer",
  finance_approver: "Finance approver",
};

export const INVITE_CEILING_OPTIONS: readonly InviteOption[] = Object.freeze(
  Object.keys(ROLE_OPERATIONS).map((role) => ({
    value: `ceiling:${role}`,
    label: ROLE_LABELS[role] ?? role.replace(/_/g, " "),
  })),
);
