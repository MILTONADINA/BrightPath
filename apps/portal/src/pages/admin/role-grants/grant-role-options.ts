// Closed OWNER-GRANT-001 school-administrator delegation projection of
// backend/src/auth/role-grants/first-school-role.catalogue.ts. No custom roles.
export const ROLE_OPERATIONS: Readonly<Record<string, readonly string[]>> = {
  teacher: [
    'BP-ATTENDANCE-SESSION-001', 'BP-ATTENDANCE-CAPTURE-001', 'BP-ATTENDANCE-COMMIT-001',
    'BP-ATTENDANCE-CORRECT-001', 'BP-ATTENDANCE-PROJECTION-001', 'BP-GRADE-DRAFT-001', 'BP-GRADE-SUBMIT-001',
  ],
  finance_preparer: [
    'BP-FEE-ITEM-001', 'BP-INVOICE-ISSUE-001', 'BP-FIN-MANUAL-SETTLEMENT-001', 'BP-PAYMENT-ALLOCATE-001',
    'BP-FIN-CORRECTION-001', 'BP-STATEMENT-VIEW-001', 'BP-FIN-VIEW-001',
  ],
  finance_approver: ['BP-FIN-CORRECTION-001:APPROVE', 'BP-STATEMENT-VIEW-001', 'BP-FIN-VIEW-001'],
};
