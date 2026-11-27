import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import { payrollRuntimeBlockers } from './payroll-register-gate';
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
  /**
   * OWNER-EXPORT-001 receipt admitting payroll bank-file generation and
   * retrieval in this profile. Absent means both stay disabled, even with
   * payroll enabled (FIRST_SCHOOL_PORTAL_V1 keeps exports disabled).
   */
  exportAdmissionRef: string | null;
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
      cohort && /^[1-9]\d*$/.test(cohort) ? Number(cohort) : undefined, // justified: privacy cohort-size threshold, not pay
    exportAdmissionRef: env.PAYROLL_EXPORT_ADMISSION_REF || null,
  };
}

@Injectable()
export class PayrollProfileService {
  /**
   * Fail closed in a restricted (production) runtime while any BP-PAYROLL
   * register cell is PENDING (FR-031). Local and test sandbox routes stay
   * usable because the check applies only to restricted runtimes.
   */
  current(): PayrollRuntimeProfile {
    const profile = payrollProfileFromEnv(process.env);
    if (
      profile.payrollEnabled === true &&
      isReleaseRestrictedRuntime(process.env)
    ) {
      const blockers = payrollRuntimeBlockers();
      if (blockers.length > 0) {
        throw new ServiceUnavailableException({
          statusCode: 503,
          error: 'Service Unavailable',
          code: 'PAYROLL_REGISTER_PENDING',
          message: 'Payroll activation is blocked by pending register cells.',
          blockers,
        });
      }
    }
    return profile;
  }
}
