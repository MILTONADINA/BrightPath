import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { hashInvitationToken } from './invitation-token.helper';
import {
  INVITATION_INVALID_CODE,
  maskInvitationEmail,
} from './invitation-generic-failure.helper';
import type { Feature96InvitationPreviewResponseDto } from './dto/invitation-preview-body.dto';

/**
 * Pre-principal invitation preview (feature 96, O-96-3). Lookup is by the
 * keyed HMAC digest only (equality on a fixed-length digest; the raw token is
 * never compared or stored). Expiry is evaluated with database-side `now()`
 * semantics through the WHERE clause. A valid pending invitation reveals the
 * role label, school name and a MASKED address only — never the username,
 * display name or full address. Every other cause answers one generic body.
 */
@Injectable()
export class InvitationPreviewBodyService {
  private readonly logger = new Logger(InvitationPreviewBodyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async preview(token: string): Promise<Feature96InvitationPreviewResponseDto> {
    try {
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: {
          invitation_token: hashInvitationToken(token),
          status: 'pending',
          expires_at: { gt: new Date() },
        },
        select: {
          id: true,
          tenant_id: true,
          organization_id: true,
          role: true,
          email: true,
          expires_at: true,
        },
      });
      if (!invitation) return { valid: false, code: INVITATION_INVALID_CODE };
      const school = invitation.organization_id
        ? await this.prisma.organizations.findFirst({
            where: {
              id: invitation.organization_id,
              tenant_id: invitation.tenant_id,
            },
            select: { name: true },
          })
        : null;
      return {
        valid: true,
        role: invitation.role,
        school_name: school?.name ?? null,
        masked_email: maskInvitationEmail(invitation.email),
        expires_at: invitation.expires_at,
      };
    } catch (error) {
      this.logger.warn(
        `invitation preview failed class=internal ${
          error instanceof Error ? error.name : 'unknown'
        }`,
      );
      return { valid: false, code: INVITATION_INVALID_CODE };
    }
  }
}
