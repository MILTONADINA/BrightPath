import { Injectable } from '@nestjs/common';
import { PayrollProfile } from './payroll-profile-gate';

/**
 * Runtime payroll profile read from explicit configuration (FR-025). Every key
 * has no default: an absent key means disabled or undefined, never a fallback.
 * Live provider environments are not admitted in this round.
 */
export interface PayrollRuntimeProfile extends PayrollProfile {
  separationOfDuties: boolean | undefined;
  providerEnvironment: 'SANDBOX' | undefined;
  /** Approved small-cohort disclosure threshold (FR-028); absent means refuse. */
  disclosureMinCohort: number | undefined;
}

export function payrollProfileFromEnv(
  env: NodeJS.ProcessEnv,
): PayrollRuntimeProfile {
  const sod = env.PAYROLL_SEPARATION_OF_DUTIES;
  const cohort = env.PAYROLL_DISCLOSURE_MIN_COHORT;
  return {
    payrollEnabled: env.PAYROLL_ENABLED === 'true',
    approvedProfileRef: env.PAYROLL_APPROVED_PROFILE_REF || null,
    separationOfDuties:
      sod === 'true' ? true : sod === 'false' ? false : undefined,
    providerEnvironment:
      env.PAYROLL_PROVIDER_ENVIRONMENT === 'SANDBOX' ? 'SANDBOX' : undefined,
    disclosureMinCohort:
      cohort && /^[1-9]\d*$/.test(cohort) ? Number(cohort) : undefined,
  };
}

@Injectable()
export class PayrollProfileService {
  current(): PayrollRuntimeProfile {
    return payrollProfileFromEnv(process.env);
  }
}
