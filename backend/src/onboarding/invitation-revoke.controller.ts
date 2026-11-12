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
  Feature96InvitationRevokeDto,
  Feature96InvitationRevokeResponseDto,
} from './dto/invitation-revoke.dto';
import { InvitationRevokeService } from './invitation-revoke.service';

/**
 * POST /invitations/:id/revoke (BP-INVITATION-REVOKE-001, feature 96).
 * School administrators revoke staff invitations within their ceiling; the
 * platform operator revokes administrator invitations. Rate limited per caller
 * and idempotent by `intent_id`.
 */
@ApiTags('Onboarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('invitations')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class InvitationRevokeController {
  constructor(private readonly service: InvitationRevokeService) {}

  @Post(':id/revoke')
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
  @ApiOperation({ summary: 'Revoke one unused invitation immediately' })
  @ApiOkResponse({ type: Feature96InvitationRevokeResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed id or body' })
  @ApiNotFoundResponse({ description: 'Invitation not found' })
  @ApiConflictResponse({
    description:
      'INVITATION.NOT_REVOCABLE (generic), or intent id reused for a different revocation',
  })
  @ApiTooManyRequestsResponse({ description: 'Rate limited' })
  revoke(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Feature96InvitationRevokeDto,
  ) {
    return this.service.revoke(
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorId: requireActorId(req.user?.sub ?? req.user?.userId),
      },
      id,
      dto,
    );
  }
}
