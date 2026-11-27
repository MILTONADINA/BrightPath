import { Injectable } from '@nestjs/common';

/**
 * Feature 93 reactivation dependency port (FR-013).
 *
 * The prior release/cohort profile (feature 08), legal/provider evidence
 * (feature 24 / provider rows) and target-release artifact compatibility
 * (ADR-007) have no implemented source yet. Until they do, this adapter
 * answers fail-closed: the profile is not current, evidence has no expiry on
 * record (expired) and artifacts are not proven compatible. Quota usage and
 * limits come from the new terms when those are catalogued; none are invented.
 */
export interface ReactivationDependencies {
  priorProfileCurrent: boolean;
  evidenceExpiresAt: Date | null;
  artifactsCompatible: boolean;
  usage: { students: number; staff: number; storageBytes: number };
  limits: {
    students: number | null;
    staff: number | null;
    storageBytes: number | null;
  };
}

@Injectable()
export class SaasReactivationDependencyAdapter {
  resolve(
    _tenantId: string,
    _newTermsRef: string,
  ): Promise<ReactivationDependencies> {
    return Promise.resolve({
      priorProfileCurrent: false,
      evidenceExpiresAt: null,
      artifactsCompatible: false,
      usage: { students: 0, staff: 0, storageBytes: 0 },
      limits: { students: null, staff: null, storageBytes: null },
    });
  }
}
