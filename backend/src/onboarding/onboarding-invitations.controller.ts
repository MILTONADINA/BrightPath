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
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  getSchemaPath,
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
import {
  InvitationLookupErrorResponseDto,
  InvitationPreviewResponseDto,
} from './dto/invitation-preview-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Onboarding')
@ApiExtraModels(InvitationPreviewResponseDto, InvitationLookupErrorResponseDto)
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingInvitationsController {
  constructor(
    private readonly onboardingService: OnboardingService,
    private readonly acceptanceService: OnboardingInvitationAcceptanceService,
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
   * Look up an invitation by its token.
   * Public — used before user is authenticated.
   */
  @Get('invitation/:token')
  @ApiOperation({ summary: 'Look up an invitation by token' })
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(InvitationPreviewResponseDto) },
        { $ref: getSchemaPath(InvitationLookupErrorResponseDto) },
      ],
    },
  })
  @Throttle({ long: { ttl: 60000, limit: 10 } }) // 10/min — prevent brute-force token guessing
  @Public()
  async getInvitationByToken(@Param('token') token: string) {
    return this.acceptanceService.getInvitationByToken(token);
  }

  /** Accept an invitation for the authenticated user by token. */
  @Post('invitation/accept')
  @HttpCode(HttpStatus.OK)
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
