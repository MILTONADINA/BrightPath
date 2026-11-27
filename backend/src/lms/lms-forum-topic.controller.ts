import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RequiresRemovedDiscussionCapability } from './lms-forum-route-merge.helper';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsForumReplyCreateDto,
  LmsForumReplyStateDto,
  LmsForumTopicCreateDto,
  LmsForumTopicReadDto,
  LmsForumTopicReadQueryDto,
  LmsForumTopicStateDto,
} from './dto/lms-forum-topic.dto';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import {
  CONTRIBUTION_CREATE_THROTTLE,
  FORUM_IDEMPOTENCY_HEADER,
  forumActorOf,
} from './lms-forum-actor.helper';
import { LmsForumTopicService } from './lms-forum-topic.service';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/**
 * Versioned topics and replies (BP-BLUEPRINT-0651-001 / 0652-001). Staff
 * route roles only; student/guardian participation is LB-08 (out of scope).
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@Roles(...LMS_FORUM_AUTHOR_ROLES)
@RequireLmsCapability('discussion')
export class LmsForumTopicController {
  constructor(private readonly service: LmsForumTopicService) {}

  @Post('forums/:forumId/topics')
  @HttpCode(HttpStatus.CREATED)
  @RequiresRemovedDiscussionCapability(LMS_DISCUSSION_CAPABILITY.TOPIC_DRAFT)
  @Throttle(CONTRIBUTION_CREATE_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Create a versioned rich-text topic in an active forum',
  })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 201, type: LmsForumTopicStateDto })
  @ApiResponse({ status: 400, description: 'LMS.RICH_TEXT.INVALID' })
  @ApiResponse({ status: 409, description: 'LMS.FORUM.NOT_ACTIVE' })
  createTopic(
    @Param('forumId', ParseUUIDPipe) forumId: string,
    @Body() dto: LmsForumTopicCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createTopic(forumActorOf(req), forumId, dto);
  }

  @Get('topics/:topicId')
  @ApiOperation({ summary: 'Read a topic; counters are telemetry only' })
  @ApiParam({ name: 'topicId', format: 'uuid' })
  @ApiOkResponse({ type: LmsForumTopicReadDto })
  readTopic(
    @Param('topicId', ParseUUIDPipe) topicId: string,
    @Query() query: LmsForumTopicReadQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.readTopic(forumActorOf(req), topicId, query);
  }

  @Post('topics/:topicId/replies')
  @HttpCode(HttpStatus.CREATED)
  @RequiresRemovedDiscussionCapability(LMS_DISCUSSION_CAPABILITY.REPLY)
  @Throttle(CONTRIBUTION_CREATE_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Create a versioned reply bound to the topic version',
  })
  @ApiParam({ name: 'topicId', format: 'uuid' })
  @ApiResponse({ status: 201, type: LmsForumReplyStateDto })
  @ApiResponse({
    status: 409,
    description: 'LMS.TOPIC.LOCKED or LMS.FORUM.NOT_ACTIVE',
  })
  createReply(
    @Param('topicId', ParseUUIDPipe) topicId: string,
    @Body() dto: LmsForumReplyCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createReply(forumActorOf(req), topicId, dto);
  }
}
