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
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsForumContributionTransitionDto,
  LmsForumTopicStateDto,
} from './dto/lms-forum-topic.dto';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import {
  FORUM_IDEMPOTENCY_HEADER,
  FORUM_TRANSITION_THROTTLE,
  forumActorOf,
} from './lms-forum-actor.helper';
import { LmsForumTopicService } from './lms-forum-topic.service';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

const CONFLICTS =
  'LMS.TOPIC.TRANSITION_INVALID, LMS.FORUM.VERSION_CONFLICT or ' +
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

/**
 * Topic moderation transitions (BP-BLUEPRINT-0651-001): pin/unpin need
 * lms.topic.pin and lock/unlock need lms.topic.lock; each writes an
 * attributable transition row. No Boolean is client-settable.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/topics')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@Roles(...LMS_FORUM_AUTHOR_ROLES)
@RequireLmsCapability('discussion')
export class LmsForumTopicModerationController {
  constructor(private readonly service: LmsForumTopicService) {}

  @Post(':topicId/pin')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Pin a topic' })
  @ApiParam({ name: 'topicId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumTopicStateDto })
  @ApiResponse({ status: 403, description: 'AUTH.CAPABILITY.REQUIRED' })
  @ApiResponse({ status: 409, description: CONFLICTS })
  pin(
    @Param('topicId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumContributionTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.topicTransition(forumActorOf(req), 'pin', id, dto);
  }

  @Post(':topicId/unpin')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Unpin a topic' })
  @ApiParam({ name: 'topicId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumTopicStateDto })
  @ApiResponse({ status: 403, description: 'AUTH.CAPABILITY.REQUIRED' })
  @ApiResponse({ status: 409, description: CONFLICTS })
  unpin(
    @Param('topicId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumContributionTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.topicTransition(forumActorOf(req), 'unpin', id, dto);
  }

  @Post(':topicId/lock')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Lock a topic to new replies' })
  @ApiParam({ name: 'topicId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumTopicStateDto })
  @ApiResponse({ status: 403, description: 'AUTH.CAPABILITY.REQUIRED' })
  @ApiResponse({ status: 409, description: CONFLICTS })
  lock(
    @Param('topicId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumContributionTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.topicTransition(forumActorOf(req), 'lock', id, dto);
  }

  @Post(':topicId/unlock')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Unlock a topic' })
  @ApiParam({ name: 'topicId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumTopicStateDto })
  @ApiResponse({ status: 403, description: 'AUTH.CAPABILITY.REQUIRED' })
  @ApiResponse({ status: 409, description: CONFLICTS })
  unlock(
    @Param('topicId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumContributionTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.topicTransition(forumActorOf(req), 'unlock', id, dto);
  }
}
