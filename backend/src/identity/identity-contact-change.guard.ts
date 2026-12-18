import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  Optional,
} from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertIdentityCapability } from '../common/capabilities/identity.capabilities';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { assertRouteRequirementAdmitted } from './identity-route-admission.helper';

/**
 * US-21.4 / FR-027 release gate. Listed BEFORE RecentReauthGuard on every
 * contact-change route, so in FIRST_SCHOOL_PORTAL_V1 the operation answers
 * RELEASE.OPERATION.DISABLED before the step-up guard reads any session proof
 * and before any domain read (FR-005, FR-027: "absent or server-denied").
 */
@Injectable()
export class ContactChangeGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    // INV-AUTHZ-190: the single runtime admission term, then the cells.
    assertRouteRequirementAdmitted(
      'BP-ACCOUNT-CONTACT-001',
      this.release,
      context,
    );
    return true;
  }
}

/**
 * Operator-assisted old-channel evidence (LB-06-F08): the release gate, then
 * the deny-by-default capability (OWNER-GRANT-001), then a tenant-wide
 * authorising scope, because the principal's account is not one school's
 * record and a school-scoped role cannot vouch for it.
 */
@Injectable()
export class ContactChangeOperatorGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    assertRouteRequirementAdmitted(
      'BP-ACCOUNT-CONTACT-001',
      this.release,
      context,
    );
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    assertIdentityCapability(
      req.authorizedRoles ?? [],
      'identity.contact.operator_assist',
    );
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'This action is not permitted.',
    );
    return true;
  }
}
