import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { APP_ROLES } from '../auth/app-roles';
import { cancelPendingInvitation } from './invitation-resend.guard';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { findInvitationPage } from './invitations-list-page.helper';

/** Capability rows that authorize the invitation-management routes. */
const INVITATION_MANAGEMENT_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
];

/**
 * Tenant-scoped invitation listing + legacy cancel for the staff-management UI.
 *
 * Feature 96 FR-009: the legacy same-row resend (token rotation + expiry
 * reset) is removed; re-send is POST /invitations/:id/reissue (revoke plus a
 * NEW invitation, InvitationReissueService). No path here rotates a token.
 *
 * Backed by public.user_invitations_v2. The caller's JWT tenant is the only
 * tenant ever read or written, so an admin can never list or cancel another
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
   * re-issue and cancel apply the same school check, so a listed row is always actionable.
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
    );
  }

  /**
   * Cancel an invitation: soft-cancel by flipping status to 'cancelled'. Only
   * invitations in the caller's tenant can be cancelled, so an admin can never
   * cancel another tenant's invitation by guessing an id. The current actor
   * must also retain authority to grant the invitation's stored role.
   */
  async cancelInvitation(
    id: string,
    tenantId: string | undefined,
    actorUserId?: string,
  ) {
    const tenant = this.assertTenant(tenantId);
    const invitationId = await cancelPendingInvitation(
      this.prisma,
      id,
      tenant,
      actorUserId,
    );
    return { success: true, invitation_id: invitationId };
  }
}
