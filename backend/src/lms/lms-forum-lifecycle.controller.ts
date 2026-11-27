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
  LmsForumCreateDto,
  LmsForumLifecycleViewDto,
  LmsForumListPageDto,
  LmsForumListQueryDto,
  LmsForumTransitionDto,
} from './dto/lms-forum-lifecycle.dto';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import {
  FORUM_CONFLICT_DOC,
  FORUM_IDEMPOTENCY_HEADER,
  FORUM_TRANSITION_THROTTLE,
  forumActorOf,
} from './lms-forum-actor.helper';
import { LmsForumLifecycleService } from './lms-forum-lifecycle.service';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/**
 * Forum lifecycle (BP-BLUEPRINT-0650-001). Route roles only admit staff; each
 * transition additionally needs its distinct capability, checked in the service.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/forums')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@Roles(...LMS_FORUM_AUTHOR_ROLES)
@RequireLmsCapability('discussion')
export class LmsForumLifecycleController {
  constructor(private readonly service: LmsForumLifecycleService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Create a draft forum on exactly one anchor' })
  @ApiResponse({ status: 201, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 400, description: 'LMS.FORUM.ANCHOR_INVALID' })
  create(@Body() dto: LmsForumCreateDto, @Req() req: RoleScopedRequest) {
    return this.service.createDraft(forumActorOf(req), dto);
  }

  @Get()
  @RequiresRemovedDiscussionCapability(LMS_DISCUSSION_CAPABILITY.READ)
  @ApiOperation({ summary: 'List active forums (plus own/reviewable drafts)' })
  @ApiOkResponse({ type: LmsForumListPageDto })
  list(@Query() query: LmsForumListQueryDto, @Req() req: RoleScopedRequest) {
    return this.service.list(forumActorOf(req), query);
  }

  @Post(':forumId/review')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Review a draft forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 409, description: FORUM_CONFLICT_DOC })
  review(
    @Param('forumId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(forumActorOf(req), 'review', id, dto);
  }

  @Post(':forumId/publish')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Publish (activate) a reviewed forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 409, description: FORUM_CONFLICT_DOC })
  publish(
    @Param('forumId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(forumActorOf(req), 'publish', id, dto);
  }
}
