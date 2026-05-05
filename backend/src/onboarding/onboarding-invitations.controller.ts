import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OnboardingService } from './onboarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
  email?: string;
}

@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingInvitationsController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('invitations')
  @ApiOperation({ summary: 'Create an invitation for a new user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async createInvitation(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateInvitationDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.userId || req.user?.sub;

    return this.onboardingService.createInvitation(tenantId, userId, dto);
  }

  /**
   * Look up an invitation by its token.
   * Public — used before user is authenticated.
   */
  @Get('invitation/:token')
  @ApiOperation({ summary: 'Look up an invitation by token' })
  @Throttle({ long: { ttl: 60000, limit: 10 } }) // 10/min — prevent brute-force token guessing
  @Public()
  async getInvitationByToken(@Param('token') token: string) {
    try {
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: { invitation_token: token, status: 'pending' },
      });
      if (!invitation) return { error: 'Invitation not found or expired' };
      return invitation;
    } catch {
      return { error: 'Failed to fetch invitation' };
    }
  }

  /** Accept an invitation by token and user ID. */
  @Post('invitation/accept')
  @SkipRoles()
  @ApiOperation({ summary: 'Accept an invitation' })
  async acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptInvitationDto,
  ) {
    try {
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: { invitation_token: dto.invitationToken, status: 'pending' },
      });
      if (!invitation)
        return {
          success: false,
          error: 'Invitation not found or already accepted',
        };
      if (invitation.expires_at < new Date())
        return { success: false, error: 'Invitation has expired' };

      const userEmail = user.email?.toLowerCase();
      const invitationEmail = invitation.email?.toLowerCase();
      if (invitationEmail && userEmail && invitationEmail !== userEmail) {
        return {
          success: false,
          error: 'This invitation was sent to a different email address',
        };
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.user_invitations_v2.update({
          where: { id: invitation.id },
          data: { status: 'accepted', accepted_at: new Date() },
        });
        const profileData = {
          tenant_id: invitation.tenant_id,
          // Dual-write during the school_id → organization_id transition
          // (Q-3). Both columns share the same FK target (organizations.id).
          school_id: invitation.school_id,
          organization_id: invitation.school_id,
          full_name: invitation.display_name,
          email: invitation.email,
        };
        await tx.profiles.upsert({
          where: { id: user.sub },
          update: profileData,
          create: { id: user.sub, ...profileData },
        });
        await tx.user_roles.create({
          data: {
            user_id: user.sub,
            tenant_id: invitation.tenant_id,
            // invitation.school_id is itself an organization_id (the
            // user_invitations_v2.school_id column also FKs to
            // organizations(id), pending its own rename — see
            // docs/CTO_QUALITY_STATE.md). Drop the value into the now
            // correctly-named user_roles.organization_id field.
            organization_id: invitation.school_id,
            role: invitation.role,
          },
        });
        await tx.audit_logs
          .create({
            data: {
              user_id: user.sub,
              action: 'invitation_accepted',
              resource_type: 'invitation',
              resource_id: invitation.id,
              status: 'success',
              changes: {
                role: invitation.role,
                invited_by: invitation.invited_by,
                tenant_id: invitation.tenant_id,
                school_id: invitation.school_id,
              },
              tenant_id: invitation.tenant_id,
            },
          })
          .catch(() => {
            /* non-blocking */
          });
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }
}
