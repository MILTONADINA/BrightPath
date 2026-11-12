import { Injectable, Logger } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ReleaseAdmissionDecision } from '../common/release-operation-admission';
import {
  admitReleaseOperation,
  UNAVAILABLE_RELEASE_ADMISSION_INPUTS,
  type ReleaseTrustAdmissionInputs,
} from '../common/release-trust-admission.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
} from './cohort-profiles-schema';
import {
  findActiveCohortKey,
  findActiveManifest,
} from './release-control-read.helper';
import { releaseEnvironment } from './release-environment';

/**
 * Operation catalogue (ADR-007, LB-09). The catalogue is not assigned yet, so
 * it is empty and every operation stays denied by default. Replacing this set
 * is an owner and release-authority act, never a runtime switch.
 */
export const RELEASE_OPERATION_CATALOGUE: ReadonlySet<string> =
  new Set<string>();

/**
 * Operations whose profile row is ENABLED. No profile row carries an operation
 * enablement yet (the profile cells hold reach dimensions only), so this is
 * empty and nothing is enabled through the profile.
 */
export const PROFILE_ENABLED_OPERATIONS: ReadonlySet<string> =
  new Set<string>();

/**
 * Runtime release admission read (feature 08 FR-006, BP-RELEASE-AC-001,
 * INV-AUTHZ-028). Loads the ACTIVE verified manifest of the caller tenant's
 * cohort in this runtime environment and asks the pure decision. The tenant
 * comes from the verified token and the environment from the deployment;
 * neither is caller-selected. Any read failure answers
 * RELEASE.AUTHORITY.UNAVAILABLE; no manifest in force answers
 * RELEASE.OPERATION.DISABLED. This service does not wire itself into routing
 * and does not replace or relax ReleaseAdmissionGuard.
 */
@Injectable()
export class ReleaseOperationAdmissionService {
  private readonly logger = new Logger(ReleaseOperationAdmissionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async decideForTenant(
    tenantId: string,
    operationId: string,
    now: Date = new Date(),
  ): Promise<ReleaseAdmissionDecision> {
    return admitReleaseOperation(
      operationId,
      await this.readInputs(tenantId),
      now,
    );
  }

  private async readInputs(
    tenantId: string,
  ): Promise<ReleaseTrustAdmissionInputs> {
    if (!tenantId) return this.inputs(null);
    try {
      return await requireAppliedSchema(
        COHORT_PROFILES_FEATURE,
        COHORT_PROFILES_MIGRATION,
        async () => {
          const cohortKey = await findActiveCohortKey(this.prisma, tenantId);
          if (!cohortKey) return this.inputs(null);
          return this.inputs(
            await findActiveManifest(
              this.prisma,
              releaseEnvironment(),
              cohortKey,
            ),
          );
        },
      );
    } catch {
      // No identifier, payload or error text is logged (INV-SEC-005).
      this.logger.warn(
        'Release authority read failed; admission is unavailable.',
      );
      return UNAVAILABLE_RELEASE_ADMISSION_INPUTS;
    }
  }

  private inputs(
    activeManifest: ReleaseTrustAdmissionInputs['activeManifest'],
  ): ReleaseTrustAdmissionInputs {
    return {
      activeManifest,
      catalogueOperations: RELEASE_OPERATION_CATALOGUE,
      profileEnabledOperations: PROFILE_ENABLED_OPERATIONS,
      authorityAvailable: true,
    };
  }
}
