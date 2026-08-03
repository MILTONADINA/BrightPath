import { UserRole } from '../auth/roles.decorator';

// R63: STUDENT is a first-class payer alongside PARENT. A logged-in student
// reaching the Flutter "Pay fees" flow must be able to initiate/poll an M-Pesa
// (and other gateway) charge against their OWN invoice — without STUDENT here
// every initiate/status call 403'd, killing the student payments flow. Ownership
// is still enforced per-charge: initiateMpesa runs assertCallerLinkedToInvoiceStudent
// (validateParentChildAccess, which includes the student-self check) against the
// invoice's own student, and mpesaStatus scopes via resolveAccessibleStudentIds
// (which already unions the student's own students.id) — so a student can only
// ever pay/probe their own fees, never another family's.
export const PAYMENT_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PARENT,
  UserRole.STUDENT,
];
