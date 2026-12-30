/**
 * Payroll portal gate (feature 29). DENY BY DEFAULT.
 *
 * Payroll is absent from FIRST_SCHOOL_PORTAL_V1 (decision O-29-2) and no
 * payment provider is admitted in release 1 (O-19-3). Each surface below is
 * off unless its build-time flag is the exact string "true". A flag being off
 * makes no API call at all. The backend still authorizes every call; this
 * gate is presentation only and never grants authority.
 */

type PayrollFlagEnv = Record<string, string | boolean | undefined>;

function readEnv(): PayrollFlagEnv {
  try {
    return {
      VITE_FF_PAYROLL_PORTAL: import.meta.env.VITE_FF_PAYROLL_PORTAL,
      VITE_FF_PAYROLL_PAYMENT_INITIATE: import.meta.env.VITE_FF_PAYROLL_PAYMENT_INITIATE,
      VITE_FF_PAYROLL_RECONCILE: import.meta.env.VITE_FF_PAYROLL_RECONCILE,
    };
  } catch {
    return {};
  }
}

function flagOn(name: string, env: PayrollFlagEnv): boolean {
  const value = env[name];
  return value === 'true' || value === true;
}

/** Payroll pages (runs, workspace, documents, board, corrections, My payslips). */
export const PAYROLL_PORTAL_FLAG = 'VITE_FF_PAYROLL_PORTAL';

/** Payment initiation (Pay step). Separately admitted provider operation (FR-015). */
export const PAYROLL_PAYMENT_INITIATE_FLAG = 'VITE_FF_PAYROLL_PAYMENT_INITIATE';

/**
 * Reconcile step (US-29.5, FR-017, FR-018): record SETTLED/RETURNED by citing
 * provider evidence. Off by default; never on without the portal flag.
 */
export const PAYROLL_RECONCILE_FLAG = 'VITE_FF_PAYROLL_RECONCILE';

export function isPayrollReconcileEnabled(env: PayrollFlagEnv = readEnv()): boolean {
  return isPayrollPortalEnabled(env) && flagOn(PAYROLL_RECONCILE_FLAG, env);
}

export function isPayrollPortalEnabled(env: PayrollFlagEnv = readEnv()): boolean {
  return flagOn(PAYROLL_PORTAL_FLAG, env);
}

export function isPayrollPaymentInitiateEnabled(
  env: PayrollFlagEnv = readEnv(),
): boolean {
  // Initiation is never on without the portal itself.
  return isPayrollPortalEnabled(env) && flagOn(PAYROLL_PAYMENT_INITIATE_FLAG, env);
}
