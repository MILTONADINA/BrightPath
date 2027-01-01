import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  CommModerationAppealDto,
  CommModerationAppealOutcomeDto,
  CommModerationCaseResponseDto,
  CommModerationDecisionDto,
  CommModerationStepResponseDto,
  CommModerationTriageDto,
} from '../dto/comm-moderation.dto';
import { moderationReplayView } from './comm-moderation-replay-view.helper';
import { CommModerationService } from './comm-moderation.service';
import { ModerationActingSchoolInterceptor } from './comm-moderation-acting-school.interceptor';
import { moderationCaller } from './comm-moderation-caller.helper';

/**
 * features/feature-09 FR-007, FR-008, FR-011. Moderation steps on a reported message.
 * Reviewer routes need a distinct communication capability (FR-024) and refuse a
 * conflicted actor; the grant is the stored named one at the case's school
 * (FR-024.b). Filing an appeal is the affected author's own act.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted, or the actor is conflicted',
})
@Controller('communication/moderation/cases/:reportId')
@UseGuards(SupabaseGuard)
@UseInterceptors(ModerationActingSchoolInterceptor)
export class CommModerationController {
  constructor(private readonly moderation: CommModerationService) {}

  @Get()
  @ApiOperation({ summary: 'Minimum-evidence view of a moderation case' })
  @ApiOkResponse({ type: CommModerationCaseResponseDto })
  view(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId } = moderationCaller(req);
    return this.moderation.view(tenantId, actorId, reportId);
  }

  @Post('triage')
  @ReplayedThrough(moderationReplayView)
  @ApiOperation({ summary: 'Triage a report without making a finding' })
  @ApiOkResponse({ type: CommModerationStepResponseDto })
  triage(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() dto: CommModerationTriageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId, proof, sessionId } = moderationCaller(req);
    return this.moderation.triage(
      tenantId,
      actorId,
      reportId,
      dto,
      proof[0],
      sessionId,
    );
  }

  @Post('decision')
  @ReplayedThrough(moderationReplayView)
  @ApiOperation({ summary: 'Record a reasoned moderation decision' })
  @ApiOkResponse({ type: CommModerationStepResponseDto })
  decide(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() dto: CommModerationDecisionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId, proof, sessionId } = moderationCaller(req);
    return this.moderation.decide(
      tenantId,
      actorId,
      reportId,
      dto,
      proof[0],
      sessionId,
    );
  }

  @Post('appeal')
  @ApiOperation({
    summary: 'File an appeal as the author of the decided message',
  })
  @ApiOkResponse({ type: CommModerationStepResponseDto })
  appeal(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() dto: CommModerationAppealDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId } = moderationCaller(req);
    return this.moderation.appeal(tenantId, actorId, reportId, dto);
  }

  @Post('appeal-outcome')
  @ReplayedThrough(moderationReplayView)
  @ApiOperation({ summary: 'Resolve an appeal as an independent reviewer' })
  @ApiOkResponse({ type: CommModerationStepResponseDto })
  resolveAppeal(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() dto: CommModerationAppealOutcomeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actorId, proof, sessionId } = moderationCaller(req);
    return this.moderation.resolveAppeal(
      tenantId,
      actorId,
      reportId,
      dto,
      proof[0],
      sessionId,
    );
  }
}
