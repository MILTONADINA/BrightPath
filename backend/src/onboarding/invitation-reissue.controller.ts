import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import type { AuthenticatedRequest } from '../types/express';
import {
  Feature96InvitationReissueDto,
  Feature96InvitationReissueResponseDto,
} from './dto/invitation-reissue.dto';
import { InvitationReissueService } from './invitation-reissue.service';

/**
 * POST /invitations/:id/reissue (BP-INVITATION-REVOKE-001 FR-009, feature 96).
 * Re-send is revoke plus a NEW invitation (OWNER-INVITE-001): the delivered
 * token is never extended. Same actors, ceiling and class gate as revoke;
 * rate limited per caller and idempotent by `intent_id` (and the shared
 * IdempotencyInterceptor on the Idempotency-Key header).
 */
@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('invitations')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class InvitationReissueController {
  constructor(private readonly service: InvitationReissueService) {}

  @Post(':id/reissue')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.PLATFORM_ADMIN,
  )
  @Throttle({
    short: { limit: 5, ttl: 10000 },
    medium: { limit: 20, ttl: 60000 },
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Replays answer the first response (shared interceptor)',
  })
  @ApiOperation({
    summary: 'Revoke a pending invitation and issue a new one (re-send)',
  })
  @ApiOkResponse({ type: Feature96InvitationReissueResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed id or body' })
  @ApiNotFoundResponse({ description: 'Invitation not found' })
  @ApiConflictResponse({
    description:
      'INVITATION.NOT_REVOCABLE (generic), or intent id reused for a different request',
  })
  @ApiTooManyRequestsResponse({ description: 'Rate limited' })
  reissue(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Feature96InvitationReissueDto,
  ): Promise<Feature96InvitationReissueResponseDto> {
    return this.service.reissue(
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorId: requireActorId(req.user?.sub ?? req.user?.userId),
      },
      id,
      dto,
    );
  }
}
