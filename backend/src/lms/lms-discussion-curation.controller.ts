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
  LmsDiscussionEndorseDto,
  LmsDiscussionPinDto,
  LmsDiscussionRetentionExecuteDto,
} from './dto/lms-discussion-unlocking.dto';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { RequiresRemovedForumAuthorRole } from './lms-forum-route-merge.helper';
import { LmsForumTopicService } from './lms-forum-topic.service';
import { forumActorOf } from './lms-forum-actor.helper';
import { LmsForumContributionTransitionDto, LmsForumTopicStateDto } from './dto/lms-forum-topic.dto';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/** Pin, lock, reopen and endorse (each its own capability) and retention execution. */
@ApiTags('LMS Discussion')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, LmsCapabilityGuard, LmsDiscussionCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsDiscussionCurationController {
  constructor(
    private readonly curation: LmsDiscussionCurationService,
    private readonly retention: LmsDiscussionRetentionService,
    private readonly topics: LmsForumTopicService,
  ) {}

  @Post('contributions/:id/pin')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.PIN)
  @ApiOperation({ summary: 'Pin one contribution version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Pin transition recorded' })
  pin(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionPinDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.curation.pin(lmsDiscussionActor(req), id, dto);
  }

  @Post('topics/:id/lock')
  @HttpCode(HttpStatus.OK)
  @RequiresLmsDiscussionCapability(CAP.LOCK)
  @RequiresRemovedForumAuthorRole()
  @ApiOperation({ summary: 'Lock one topic (feature 68 topic record) to new replies' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumTopicStateDto })
  lock(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumContributionTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    // OP-DEDUP-FU-FORUM-LOCK: acts on the feature 68 records topics are created in.
    return this.topics.topicTransition(forumActorOf(req), 'lock', id, dto);
  }

  @Post('topics/:id/reopen')
  @HttpCode(HttpStatus.OK)
  @RequiresLmsDiscussionCapability(CAP.REOPEN)
  @ApiOperation({ summary: 'Reopen one locked thread (separate authority)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumTopicStateDto })
  reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumContributionTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    // OP-DEDUP-FU-FORUM-LOCK: reopen acts on the same feature 68 topic record as lock.
    return this.topics.topicTransition(forumActorOf(req), 'unlock', id, dto);
  }

  @Post('answers/:id/endorse')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.ENDORSE)
  @ApiOperation({ summary: 'Endorse one exact answer version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Endorse transition recorded' })
  endorse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionEndorseDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.curation.endorse(lmsDiscussionActor(req), id, dto);
  }

  @Post('retention/plans/:id/execute')
  @HttpCode(HttpStatus.OK)
  @RequiresLmsDiscussionCapability(CAP.RETENTION_EXECUTE)
  @ApiOperation({
    summary: 'Execute one approved discussion retention plan (next batch)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Per-copy outcome counts for this run',
  })
  execute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionRetentionExecuteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.retention.execute(lmsDiscussionActor(req), id, dto);
  }
}
