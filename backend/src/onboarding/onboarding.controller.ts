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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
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
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Get incomplete onboarding state for the current user.
   * Used by SetupRequired page to determine if user should be redirected
   * to resume onboarding.
   */
  @Get('incomplete-state')
  @SkipRoles() // Any authenticated user can check their onboarding state
  @ApiOperation({ summary: 'Get incomplete onboarding state for the current user' })
  async getIncompleteState(@CurrentUser() user: AuthenticatedUser) {
    return await this.onboardingService.getIncompleteState(user.sub);
  }

  /**
   * Get onboarding state for the current user.
   * Used by onboarding wizard to check current progress.
   */
  @Get('state')
  @SkipRoles() // Any authenticated user can check their onboarding state
  @ApiOperation({ summary: 'Get onboarding state for the current user' })
  async getOnboardingState(@CurrentUser() user: AuthenticatedUser) {
    return await this.onboardingService.getOnboardingState(user.sub);
  }

  /**
   * Get onboarding status for the current user.
   * Alias for 'state' — used by EndUserOnboarding page.
   */
  @Get('status')
  @SkipRoles() // Any authenticated user can check their onboarding status
  @ApiOperation({ summary: 'Get onboarding status for the current user' })
  async getOnboardingStatus(@CurrentUser() user: AuthenticatedUser) {
    return await this.onboardingService.getOnboardingState(user.sub);
  }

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

  @Post('otp/send')
  @ApiOperation({ summary: 'Send OTP to an identifier' })
  @Public()
  async sendOtp(@Body() dto: SendOtpDto) {
    return this.onboardingService.sendOtp(dto.identifier);
  }

  @Post('otp/verify')
  @ApiOperation({ summary: 'Verify an OTP code' })
  @Public()
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.onboardingService.verifyOtp(
      dto.verificationId,
      dto.code,
      dto.identifier,
    );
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

  /**
   * Accept an invitation by token and user ID.
   * Calls the accept_user_invitation RPC server-side.
   */
  @Post('invitation/accept')
  @SkipRoles() // Any authenticated user can accept an invitation directed at them
  @ApiOperation({ summary: 'Accept an invitation' })
  async acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptInvitationDto,
  ) {
    try {
      // Find the pending invitation
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: {
          invitation_token: dto.invitationToken,
          status: 'pending',
        },
      });

      if (!invitation) {
        return { success: false, error: 'Invitation not found or already accepted' };
      }

      if (invitation.expires_at < new Date()) {
        return { success: false, error: 'Invitation has expired' };
      }

      // Verify the authenticated user's email matches the invitation
      const userEmail = user.email?.toLowerCase();
      const invitationEmail = invitation.email?.toLowerCase();
      if (invitationEmail && userEmail && invitationEmail !== userEmail) {
        return { success: false, error: 'This invitation was sent to a different email address' };
      }

      // Execute all operations in a transaction
      await this.prisma.$transaction(async (tx) => {
        // 1. Mark invitation as accepted
        await tx.user_invitations_v2.update({
          where: { id: invitation.id },
          data: {
            status: 'accepted',
            accepted_at: new Date(),
          },
        });

        // 2. Create or update user profile with tenant assignment
        await tx.profiles.upsert({
          where: { id: user.sub },
          update: {
            tenant_id: invitation.tenant_id,
            school_id: invitation.school_id,
            full_name: invitation.display_name,
            email: invitation.email,
          },
          create: {
            id: user.sub,
            tenant_id: invitation.tenant_id,
            school_id: invitation.school_id,
            full_name: invitation.display_name,
            email: invitation.email,
          },
        });

        // 3. Assign role to user
        await tx.user_roles.create({
          data: {
            user_id: user.sub,
            tenant_id: invitation.tenant_id,
            school_id: invitation.school_id,
            role: invitation.role,
          },
        });

        // 4. Audit log — track who accepted what role (RBAC audit trail)
        await tx.audit_logs.create({
          data: {
            user_id: user.sub,
            action: 'invitation_accepted',
            details: {
              invitation_id: invitation.id,
              role: invitation.role,
              invited_by: invitation.invited_by,
              tenant_id: invitation.tenant_id,
              school_id: invitation.school_id,
            },
            tenant_id: invitation.tenant_id,
          },
        }).catch(() => { /* non-blocking */ });
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Check if the current user's profile has an assigned tenant.
   * Used by frontend to poll tenant setup completion.
   */
  @Get('profile-status')
  @SkipRoles() // Any authenticated user can check their profile status
  @ApiOperation({ summary: 'Check current user profile tenant assignment' })
  async getProfileStatus(@CurrentUser() user: AuthenticatedUser) {
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: user.sub },
        select: { tenant_id: true, school_id: true },
      });
      return profile || { tenant_id: null, school_id: null };
    } catch {
      return { tenant_id: null, school_id: null };
    }
  }
}
