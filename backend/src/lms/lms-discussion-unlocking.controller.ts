import { CanonicalParseUUIDPipe } from '../common/validation/canonical-uuid';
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
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsDiscussionAppealDto,
  LmsDiscussionBlockDto,
  LmsDiscussionEscalateDto,
  LmsDiscussionQuarantineDto,
  LmsDiscussionReportDto,
} from './dto/lms-discussion-unlocking.dto';
import { LmsDiscussionSafeguardingCaseViewDto } from './dto/lms-discussion-response.dto';
import { ApiDiscussionTransitionCreated } from './lms-discussion-docs.helper';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/**
 * Moderation transitions of feature 67 (FR-002, FR-003, FR-004, FR-007,
 * FR-010, FR-012): each route needs its own exact capability; the school,
 * audience, version and intent checks happen in the services.
 */
@ApiTags('LMS Discussion')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, LmsCapabilityGuard, LmsDiscussionCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsDiscussionUnlockingController {
  constructor(
    private readonly moderation: LmsDiscussionModerationService,
    private readonly blocks: LmsDiscussionBlockService,
    private readonly safeguarding: LmsDiscussionSafeguardingService,
    private readonly appeals: LmsDiscussionAppealService,
  ) {}

  @Post('contributions/:id/report')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.REPORT)
  @ApiOperation({ summary: 'Report one contribution version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated(
    'Report transition recorded (or the existing one)',
  )
  report(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionReportDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.moderation.report(lmsDiscussionActor(req), id, dto);
  }

  @Post('contributions/:id/quarantine')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.QUARANTINE)
  @ApiOperation({ summary: 'Quarantine one contribution version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Quarantine transition recorded')
  quarantine(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionQuarantineDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.moderation.quarantine(lmsDiscussionActor(req), id, dto);
  }

  @Post('participants/:id/block')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.BLOCK)
  @ApiOperation({
    summary: "Block one participant's interaction in one thread",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Block transition recorded')
  block(
    @Param('id', CanonicalParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionBlockDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.blocks.block(lmsDiscussionActor(req), id, dto);
  }

  @Post('contributions/:id/escalate')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.ESCALATE)
  @ApiOperation({
    summary:
      'Escalate a contribution to safeguarding (returns an opaque case id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: LmsDiscussionSafeguardingCaseViewDto,
    description: 'Escalation recorded in the sealed partition',
  })
  escalate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionEscalateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.safeguarding.escalate(lmsDiscussionActor(req), id, dto);
  }

  @Post('moderation/:transitionId/appeal')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.APPEAL)
  @ApiOperation({ summary: 'Appeal one quarantine or block decision' })
  @ApiParam({ name: 'transitionId', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Appeal transition recorded')
  appeal(
    @Param('transitionId', ParseUUIDPipe) transitionId: string,
    @Body() dto: LmsDiscussionAppealDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.appeals.appeal(lmsDiscussionActor(req), transitionId, dto);
  }
}
