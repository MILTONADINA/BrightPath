import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { grantSchools } from '../auth/role-grants/school-capability-grants.helper';
import { requestSchoolCapabilityGrants } from '../auth/role-grants/request-school-capability-grants.helper';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  assertPurposeRequirementAdmitted,
  assertRouteRequirementAdmitted,
} from './identity-route-admission.helper';
import { Inject, Optional } from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';

/**
 * Release gate for invitation issue and revoke. Listed first on the route, so
 * a disabled operation is refused before the role-grant capability
 * (SchoolCapabilityGuard, OWNER-GRANT-001) and before the step-up guard reads
 * any session proof (FR-005, FR-025).
 */
function gate(
  context: ExecutionContext,
  release: ReleaseAdmissionSet,
): boolean {
  // INV-AUTHZ-190: the single runtime admission term, then the register cells.
  assertRouteRequirementAdmitted('BP-INVITATION-ISSUE-001', release, context);
  return true;
}

/**
 * The purpose an issue request asks for, read before any pipe: an absent
 * purpose is the DTO default `staff`; any other value is passed through and
 * resolves to no operation unless listed (INV-AUTHZ-355).
 */
export function invitationIssuePurpose(body: unknown): unknown {
  if (typeof body !== 'object' || body === null) return 'staff';
  const purpose = (body as { purpose?: unknown }).purpose;
  return purpose === undefined ? 'staff' : purpose;
}

/**
 * POST identity/invitations carries the staff and guardian purposes. It is
 * admitted per purpose (CTO ruling Q1, INV-AUTHZ-355): in a release-restricted
 * runtime only a purpose that resolves to its own catalogue operation (staff:
 * identity.invitation.issue) is named, never every purpose of the route.
 */
@Injectable()
export class InvitationIssueGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    assertPurposeRequirementAdmitted(
      'BP-INVITATION-ISSUE-001',
      this.release,
      context,
      (request) => invitationIssuePurpose(request.body),
    );
    return true;
  }
}

@Injectable()
export class InvitationRevokeGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    return gate(context, this.release);
  }
}

/** Not a list A operation: issue/revoke admission never enables reissue. */
@Injectable()
export class InvitationReissueGate implements CanActivate {
  constructor(
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // INV-AUTHZ-190: the single runtime admission term, then the cells.
    assertRouteRequirementAdmitted(
      'BP-INVITATION-REISSUE-001',
      this.release,
      context,
    );
    return true;
  }
}

/**
 * Reissue is a revoke plus an issue (INV-SEC-221), so the actor must hold BOTH
 * capabilities. SchoolCapabilityGuard has already admitted the reissue capability
 * and narrowed the school scope to the schools of that grant; this guard
 * requires the issue and revoke capabilities and narrows the scope to the schools
 * where the actor holds both. A role that holds one without the other, or the
 * two at different schools, never reaches the handler.
 */
@Injectable()
export class InvitationReissueCapabilityGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const grants = await requestSchoolCapabilityGrants(this.prisma, req, {
      tenantId: requireTenantId(req.user?.tenant_id),
      principalId: requestGrantPrincipalId(req),
      capabilities: ['BP-INVITATION-ISSUE-001', 'BP-INVITATION-REVOKE-001'],
    });
    const issueSchools = new Set(
      grantSchools(
        grants.filter((g) => g.capability === 'BP-INVITATION-ISSUE-001'),
      ),
    );
    const revokeSchools = new Set(
      grantSchools(
        grants.filter((g) => g.capability === 'BP-INVITATION-REVOKE-001'),
      ),
    );
    const both = (req.organizationScope?.organizationIds ?? []).filter(
      (id) => issueSchools.has(id) && revokeSchools.has(id),
    );
    if (both.length === 0) {
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: both };
    return true;
  }
}
