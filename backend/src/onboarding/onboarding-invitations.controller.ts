import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  Header,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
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
import { CreateInvitationResponseDto } from './dto/create-invitation-response.dto';
import { AcceptInvitationResponseDto } from './dto/accept-invitation-response.dto';
import { InvitationPreviewBodyService } from './invitation-preview-body.service';
import {
  Feature96LegacyInvitationPreviewResponseDto,
  Feature96LegacyInvitationTokenParamDto,
  toLegacyMaskedInvitationPreview,
} from './invitation-preview.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Onboarding')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingInvitationsController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly acceptanceService: OnboardingInvitationAcceptanceService,
    private readonly previewService: InvitationPreviewBodyService,
  ) {}

  @Post('invitations')
  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @ApiOperation({ summary: 'Create an invitation for a new user' })
  @ApiCreatedResponse({ type: CreateInvitationResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, including expires_in_hours other than 72 (OWNER-INVITE-001)',
  })
  @ApiConflictResponse({
    description:
      'An active or accepted invitation already exists for this email, or the email or username is already in use',
  })
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  async createInvitation(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateInvitationDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.userId || req.user?.sub);

    return this.onboardingService.createInvitation(tenantId, userId, dto);
  }

  /**
   * Legacy path-token preview, kept until the OWNER-INVITE-001 cutover (O-96-3).
   * Feature 96 FR-009/BR-05: delegates to the body-token preview and answers
   * the same generic/masked shape (no username, display name, full address,
   * status or expiry). Public — used before the invitee is authenticated.
   */
  @Get('invitation/:token')
  @ApiOperation({
    summary: 'Legacy: preview an invitation by path token (generic when invalid)',
    deprecated: true,
  })
  @ApiParam({ name: 'token', description: 'Invitation token (legacy form)' })
  @ApiOkResponse({ type: Feature96LegacyInvitationPreviewResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed token' })
  @ApiTooManyRequestsResponse({ description: 'Rate limited' })
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Cache-Control', 'no-store')
  @Throttle({ long: { ttl: 60000, limit: 10 } }) // 10/min — prevent brute-force token guessing
  @Public()
  async getInvitationByToken(
    @Param() params: Feature96LegacyInvitationTokenParamDto,
  ): Promise<Feature96LegacyInvitationPreviewResponseDto> {
    const body = await this.previewService.preview(params.token);
    return toLegacyMaskedInvitationPreview(body);
  }

  /**
   * Accept an invitation for the authenticated user; the token is in the body.
   * Every invalid cause answers one generic body (FR-009, US-96.3).
   */
  @Post('invitation/accept')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiTooManyRequestsResponse({ description: 'Rate limited' })
  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @ApiOkResponse({ type: AcceptInvitationResponseDto })
  @SkipRoles()
  @ApiOperation({ summary: 'Accept an invitation' })
  async acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.acceptanceService.acceptInvitation(user, dto);
  }
}
