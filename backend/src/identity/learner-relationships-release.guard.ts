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
import type { AdmissionRequest } from '../release-authority/runtime-operation-admission.helper';
import {
  identityCellOverrides,
  requestNamedRequirements,
} from './identity-route-admission.helper';

/** Singleton admission snapshot shared by relationship entry points. */
@Injectable()
export class RelationshipReleaseGate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  /**
   * INV-AUTHZ-190: the rows named for this request come from the single
   * runtime admission term (requestNamedRequirements); the register cells stay
   * deny-only, with no signed override in a release-restricted runtime.
   */
  purpose(purpose: string, request: AdmissionRequest | undefined): void {
    assertRelationshipPurposeAdmitted(
      purpose,
      requestNamedRequirements(this.release, request),
      identityCellOverrides(this.release),
    );
  }

  any(request: AdmissionRequest | undefined): void {
    assertAnyRelationshipPurposeAdmitted(
      requestNamedRequirements(this.release, request),
      identityCellOverrides(this.release),
    );
  }

  /** Purposes a read may disclose: only those whose row is admitted. */
  admittedPurposes(
    request: AdmissionRequest | undefined,
  ): RelationshipPurpose[] {
    return admittedRelationshipPurposes(
      requestNamedRequirements(this.release, request),
      identityCellOverrides(this.release),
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
