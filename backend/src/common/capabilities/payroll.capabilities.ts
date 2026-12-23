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

/**
 * Capability each feature-29 document/read route declares (any one suffices,
 * held at the employer school). Grants stay deny-by-default: the production
 * source reads stored named school grants (feature 29 D29-GRANTS, PROVISIONAL).
 */
export const PAYROLL_ROUTE_CAPABILITIES: Readonly<
  Record<string, readonly PayrollCapability[]>
> = Object.freeze({
  'GET /payroll/runs': ['payroll.prepare', 'payroll.approve'],
  'GET /payroll/runs/:runId': ['payroll.prepare', 'payroll.approve'],
  'POST /payroll/runs/:runId/payslips': ['payroll.export'],
  'GET /payroll/payslips': ['payroll.payslip.read-own'],
  'GET /payroll/payslips/:payslipId': [
    'payroll.payslip.read-own',
    'payroll.approve',
    'payroll.export',
  ],
  'POST /payroll/runs/:runId/bank-exports': ['payroll.export'],
  'GET /payroll/runs/:runId/bank-exports/:exportId': ['payroll.export'],
});
