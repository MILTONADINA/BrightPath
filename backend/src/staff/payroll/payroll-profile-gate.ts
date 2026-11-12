/**
 * Jurisdiction and profile gate (FR-025). Payroll is disabled unless an
 * approved employer profile explicitly enables it. There is no default: a
 * missing or undefined flag is treated as disabled, and the refusal uses the
 * registered disabled-operation code (O-53-4) without revealing payroll data.
 */
export const RELEASE_OPERATION_DISABLED = 'RELEASE.OPERATION.DISABLED';

export interface PayrollProfile {
  payrollEnabled: boolean | undefined;
  /** Approved employer-country profile identifier; required when enabled. */
  approvedProfileRef: string | null;
}

export function assertPayrollEnabled(
  profile: PayrollProfile,
): { ok: true } | { ok: false; code: typeof RELEASE_OPERATION_DISABLED } {
  if (profile.payrollEnabled !== true || profile.approvedProfileRef === null) {
    return { ok: false, code: RELEASE_OPERATION_DISABLED };
  }
  return { ok: true };
}
