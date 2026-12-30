import { Injectable } from '@nestjs/common';

export const MEDICATION_PRESCRIBER_PORT = 'MEDICATION_PRESCRIBER_PORT';
export const MEDICATION_ADMINISTRATION_POLICY_PORT =
  'MEDICATION_ADMINISTRATION_POLICY_PORT';

/**
 * Current ordering authority for a medication for one learner (LB-07). The school's
 * clinical ordering policy supplies it; a nurse visit, a parent message or a prior
 * administration is never a grant.
 */
export interface MedicationPrescriberPort {
  prescriberHasAuthority(input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    learnerId: string;
    medicationRef: string;
  }): Promise<boolean>;
}

/**
 * The school's administration policy (LB-07): the actor's administering authority,
 * the required safety checks and the safe interval between administrations. The
 * platform never supplies these values; a null answer means no policy exists and
 * administration is refused.
 */
export interface MedicationAdministrationPolicy {
  canAdminister: boolean;
  requiredChecks: readonly string[];
  safeIntervalMinutes: number;
}

export interface MedicationAdministrationPolicyPort {
  administrationPolicy(input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    learnerId: string;
  }): Promise<MedicationAdministrationPolicy | null>;
}

/** Fail closed: no prescriber authority policy is configured. */
@Injectable()
export class UnconfiguredMedicationPrescribers implements MedicationPrescriberPort {
  prescriberHasAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Fail closed: no administration policy is configured, so nothing is administered. */
@Injectable()
export class UnconfiguredMedicationAdministrationPolicy implements MedicationAdministrationPolicyPort {
  administrationPolicy(): Promise<MedicationAdministrationPolicy | null> {
    return Promise.resolve(null);
  }
}
