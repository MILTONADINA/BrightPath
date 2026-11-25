import { Inject, Injectable, Optional } from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  admittedRelationshipPurposes,
  assertAnyRelationshipPurposeAdmitted,
  assertRelationshipPurposeAdmitted,
} from './learner-relationships-access.helper';
import type { RelationshipPurpose } from './learner-relationship.rules';
import {
  IDENTITY_CAPABILITY_GRANTS,
  rolesGrantIdentityCapability,
  type IdentityCapability,
} from '../common/capabilities/identity.capabilities';
import { ForbiddenException } from '@nestjs/common';

/** Singleton admission snapshot shared by relationship entry points. */
@Injectable()
export class RelationshipReleaseGate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  purpose(purpose: string): void {
    assertRelationshipPurposeAdmitted(
      purpose,
      this.release.admitted,
      this.release.cellOverrides,
    );
  }

  any(): void {
    assertAnyRelationshipPurposeAdmitted(
      this.release.admitted,
      this.release.cellOverrides,
    );
  }

  /** Purposes a read may disclose: only those whose row is admitted. */
  admittedPurposes(): RelationshipPurpose[] {
    return admittedRelationshipPurposes(
      this.release.admitted,
      this.release.cellOverrides,
    );
  }

  /**
   * Identity capability check: the production grants (empty until
   * OWNER-GRANT-001) or the staging-only grants this admission set carries.
   */
  capability(roles: readonly string[], capability: IdentityCapability): void {
    const staging = this.release.identityGrants ?? {};
    if (
      rolesGrantIdentityCapability(
        roles,
        capability,
        IDENTITY_CAPABILITY_GRANTS,
      ) ||
      rolesGrantIdentityCapability(roles, capability, staging)
    )
      return;
    throw new ForbiddenException('This action is not permitted.');
  }
}
