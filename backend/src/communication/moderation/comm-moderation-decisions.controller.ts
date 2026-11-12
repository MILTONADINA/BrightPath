import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  CommModerationRestorationResponseDto,
  CommModerationRestoreDto,
  CommModerationRestrictDto,
  CommModerationRestrictionResponseDto,
} from '../dto/comm-moderation.dto';
import { CommModerationService } from './comm-moderation.service';

/**
 * features/feature-09 FR-010, FR-009 (US-09.2). Restriction and restoration act on a
 * moderation decision. Each needs its own communication capability, checked on
 * admission and again at the effect; no grant source is decided (OWNER-GRANT-001), so
 * both refuse with COMM_CAPABILITY_NOT_GRANTED. The actor always comes from the session.
 * Moderation rate limit 60/min (provisional planning value from the spec).
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Capability not granted or withdrawn at the effect, the actor is conflicted, or a triage actor tried to restrict',
})
@ApiNotFoundResponse({ description: 'Decision not found in this tenant' })
@ApiConflictResponse({
  description:
    'Step not allowed in the case state, appeal not successful, intent reused or concurrent step',
})
@ApiBadRequestResponse({ description: 'Validation failed' })
@Controller('communication/moderation/decisions/:decisionId')
@UseGuards(SupabaseGuard)
@Throttle({ long: { ttl: 60000, limit: 60 } })
export class CommModerationDecisionsController {
  constructor(private readonly moderation: CommModerationService) {}

  @Post('restrictions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Impose a reasoned, time-bound restriction under a decision',
  })
  @ApiCreatedResponse({ type: CommModerationRestrictionResponseDto })
  restrict(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: CommModerationRestrictDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId } = ctx(req);
    return this.moderation.restrict(tenantId, actorId, decisionId, dto);
  }

  @Post('restorations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record remedies after a successful appeal; revoked access is rechecked, never recreated',
  })
  @ApiCreatedResponse({ type: CommModerationRestorationResponseDto })
  restore(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: CommModerationRestoreDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId } = ctx(req);
    return this.moderation.restore(tenantId, actorId, decisionId, dto);
  }
}

function ctx(req: AuthenticatedRequest) {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
  };
}
