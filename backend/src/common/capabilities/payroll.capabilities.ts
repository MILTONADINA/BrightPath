/**
 * Payroll capability vocabulary (FEATURE-29). Capability ids only: who holds
 * them is decided by a grant source, never by a role label (OWNER-GRANT-001).
 * Until a grant source exists every capability-gated payroll operation refuses.
 */
export const PAYROLL_CAPABILITIES = [
  'payroll.prepare',
  'payroll.approve',
  'payroll.export',
  'payroll.payment.initiate',
  'payroll.reconcile',
  'payroll.recovery',
  'payroll.aggregate.read',
  'payroll.payslip.read-own',
] as const;

export type PayrollCapability = (typeof PAYROLL_CAPABILITIES)[number];
