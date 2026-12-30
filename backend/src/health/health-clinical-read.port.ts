import { Injectable } from '@nestjs/common';

export const HEALTH_CLINICAL_READ_PORT = 'HEALTH_CLINICAL_READ_PORT';

/**
 * Clinical-content read capability for a learner's health profile (FR-002,
 * BP-HEALTH-ENCOUNTER-001). Role rank never grants it; the school's clinical
 * authority policy supplies it (LB-07). The port is read at call time.
 */
export interface HealthClinicalReadPort {
  hasClinicalReadAuthority(input: {
    tenantId: string;
    studentId: string;
    actorId: string;
  }): Promise<boolean>;
}

/** Fail closed: no clinical authority policy is configured, so nobody reads clinical content. */
@Injectable()
export class UnconfiguredHealthClinicalRead implements HealthClinicalReadPort {
  hasClinicalReadAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
