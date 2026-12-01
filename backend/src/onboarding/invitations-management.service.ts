import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { APP_ROLES } from '../auth/app-roles';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { findInvitationPage } from './invitations-list-page.helper';

/** Capability rows that authorize the invitation-management routes. */
const INVITATION_MANAGEMENT_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
];

/**
 * Tenant-scoped invitation listing for the staff-management UI.
 *
 * Feature 96 FR-007/FR-010/FR-011/FR-012: the legacy soft-cancel
 * (cancelInvitation, status='cancelled', tenant-only predicate) is retired;
 * revocation is POST /invitations/:id/revoke (InvitationRevokeService) only.
 *
 * Feature 96 FR-009: the legacy same-row resend (token rotation + expiry
 * reset) is removed; re-send is POST /invitations/:id/reissue (revoke plus a
 * NEW invitation, InvitationReissueService). No path here rotates a token.
 *
 * Backed by public.user_invitations_v2. The caller's JWT tenant is the only
 * tenant ever read, so an admin can never list another
 * tenant's invitations by guessing an id.
 */
@Injectable()
export class InvitationsManagementService {
  constructor(private readonly prisma: PrismaService) {}

  private assertTenant(tenantId?: string): string {
    if (!tenantId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return tenantId;
  }

  /**
   * List invitations for the caller's tenant, optionally filtered by status.
   * INV-TENANCY-002: a school-scoped actor sees only invitations filed under a
   * school their own capability row (ADMIN/PRINCIPAL/OWNER) covers. Revoke,
   * re-issue apply the same school check, so a listed row is always actionable.
   */
  async list(
    tenantId: string | undefined,
    status?: string,
    actorUserId?: string,
    query: OnboardingListQueryDto = {},
  ) {
    const tenant = this.assertTenant(tenantId);
    if (!actorUserId) {
      throw new ForbiddenException(
        'Cannot resolve the caller organization scope',
      );
    }
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenant,
      actorUserId,
      INVITATION_MANAGEMENT_ROLES,
    );
    return findInvitationPage(
      this.prisma,
      {
        tenant_id: tenant,
        ...requiredOrganizationRecordScopeWhere(scope),
        ...(status ? { status } : {}),
      },
      query,
      {
        tenantId: tenant,
        schoolIds: scope.tenantWide ? null : scope.organizationIds,
      },
    );
  }
}
