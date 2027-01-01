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
  UseInterceptors,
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
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  CommModerationRestorationResponseDto,
  CommModerationRestoreDto,
  CommModerationRestrictDto,
  CommModerationRestrictionResponseDto,
} from '../dto/comm-moderation.dto';
import { moderationReplayView } from './comm-moderation-replay-view.helper';
import { CommModerationService } from './comm-moderation.service';
import { ModerationActingSchoolInterceptor } from './comm-moderation-acting-school.interceptor';
import { moderationCaller } from './comm-moderation-caller.helper';

/**
 * features/feature-09 FR-010, FR-009 (US-09.2). Restriction and restoration act on a
 * moderation decision. Each needs its own communication capability, checked on
 * admission and again at the effect, at the case's school (FR-024.b). The actor always comes from the session.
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
@UseInterceptors(ModerationActingSchoolInterceptor)
@Throttle({ long: { ttl: 60000, limit: 60 } })
export class CommModerationDecisionsController {
  constructor(private readonly moderation: CommModerationService) {}

  @Post('restrictions')
  @ReplayedThrough(moderationReplayView)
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
    const { tenantId, actorId, proof, sessionId } = moderationCaller(req);
    return this.moderation.restrict(
      tenantId,
      actorId,
      decisionId,
      dto,
      proof[0],
      sessionId,
    );
  }

  @Post('restorations')
  @ReplayedThrough(moderationReplayView)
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
    const { tenantId, actorId, proof, sessionId } = moderationCaller(req);
    return this.moderation.restore(
      tenantId,
      actorId,
      decisionId,
      dto,
      proof[0],
      sessionId,
    );
  }
}
