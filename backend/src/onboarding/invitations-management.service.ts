import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import { deliveryError } from './invitation-delivery.helper';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  cancelPendingInvitation,
  extendPendingInvitationForResend,
} from './invitation-resend.guard';

/**
 * Tenant-scoped invitation listing + resend for the staff-management UI.
 *
 * Backed by public.user_invitations_v2. The caller's JWT tenant is the only
 * tenant ever read or written, so an admin can never list or resend another
 * tenant's invitations by guessing an id.
 */
@Injectable()
export class InvitationsManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: TransactionalMailService,
  ) {}

  private assertTenant(tenantId?: string): string {
    if (!tenantId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return tenantId;
  }

  /** List invitations for the caller's tenant, optionally filtered by status. */
  async list(tenantId: string | undefined, status?: string) {
    const tenant = this.assertTenant(tenantId);
    return this.prisma.user_invitations_v2.findMany({
      where: { tenant_id: tenant, ...(status ? { status } : {}) },
      omit: {
        ...USER_INVITATIONS_V2_UNAPPLIED_OMIT,
        invitation_token: true,
      }, // SEC R65: never surface the acceptance credential
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /**
   * Resend an invitation: preserve the last delivered token, extend expiry by
   * 7 days, and report the provider result truthfully. Tenant-scoped.
   */
  async resend(id: string, tenantId: string | undefined, actorUserId?: string) {
    const tenant = this.assertTenant(tenantId);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await extendPendingInvitationForResend(
      this.prisma,
      id,
      tenant,
      actorUserId,
      expiresAt,
    );
    const delivery = await this.mail.sendInvitation({
      to: invitation.email,
      token: invitation.token,
      expiresAt,
      role: invitation.role,
      recipientName: invitation.displayName,
    });
    const error = deliveryError(delivery);
    return {
      success: delivery === 'SENT',
      invitation_id: invitation.id,
      expires_at: expiresAt,
      notification_sent: delivery === 'SENT',
      notification_error: error,
      ...(error ? { error } : {}),
    };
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
