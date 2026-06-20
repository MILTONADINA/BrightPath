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
import {
  OnboardingInvitationAcceptanceService,
  AuthenticatedUser,
} from './onboarding-invitation-acceptance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { CreateInvitationProfileDto } from './dto/create-invitation-profile.dto';
import { InvitationsManagementService } from './invitations-management.service';

@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingInvitationsController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly acceptanceService: OnboardingInvitationAcceptanceService,
    private readonly managementService: InvitationsManagementService,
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
    return this.acceptanceService.getInvitationByToken(token);
  }

  /**
   * Create the new user's profile during invitation acceptance.
   * The invitation flow signs the user up, then posts their profile fields here.
   */
  @Post('invitation-profile')
  @SkipRoles() // The newly-invited user creates their own profile post-signup
  @ApiOperation({ summary: 'Create profile during invitation acceptance' })
  async createInvitationProfile(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateInvitationProfileDto,
  ) {
    return this.managementService.createInvitationProfile(
      req.user?.tenant_id,
      req.user?.sub,
      {
        id: dto.id,
        school_id: dto.school_id,
        full_name: dto.full_name,
        email: dto.email,
        phone: dto.phone,
        gender: dto.gender,
      },
    );
  }

  /** Accept an invitation by token and user ID. */
  @Post('invitation/accept')
  @SkipRoles()
  @ApiOperation({ summary: 'Accept an invitation' })
  async acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.acceptanceService.acceptInvitation(user, dto);
  }
}
