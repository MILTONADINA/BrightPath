import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsDiscussionForumListQueryDto,
  LmsDiscussionForumPageDto,
  LmsDiscussionTopicListQueryDto,
  LmsDiscussionTopicPageDto,
} from './dto/lms-discussion-read.dto';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsDiscussionTopicsReadService } from './lms-discussion-topics-read.service';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/**
 * Forum list and topic list reads of feature 67 (FR-001, US-67.1). The
 * global ReleaseAdmissionGuard (APP_GUARD) answers the registered
 * disabled-operation response before any domain read, exactly as for the
 * sibling discussion controllers; then the exact read capability scopes the
 * schools and the service filters by current audience at the server.
 */
@ApiTags('LMS Discussion')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, LmsCapabilityGuard, LmsDiscussionCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsDiscussionTopicsController {
  constructor(private readonly reads: LmsDiscussionTopicsReadService) {}

  @Get('forums')
  @RequiresLmsDiscussionCapability(CAP.READ)
  @ApiOperation({
    summary: 'List forums in the caller’s current audience (keyset page)',
  })
  @ApiOkResponse({
    type: LmsDiscussionForumPageDto,
    description: 'One keyset page (default 25, at most 100 rows)',
  })
  @ApiResponse({ status: 403, description: 'Read capability not held' })
  @ApiResponse({
    status: 503,
    description: 'Release authority unavailable (disabled operation)',
  })
  forums(
    @Query() query: LmsDiscussionForumListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsDiscussionForumPageDto> {
    return this.reads.forums(lmsDiscussionActor(req), query);
  }

  @Get('forums/:forumId/topics')
  @RequiresLmsDiscussionCapability(CAP.READ)
  @ApiOperation({
    summary:
      'List topics of one forum (drafts only to their author; withheld content omitted)',
  })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiOkResponse({
    type: LmsDiscussionTopicPageDto,
    description: 'One keyset page (default 25, at most 100 rows)',
  })
  @ApiResponse({ status: 403, description: 'Read capability not held' })
  @ApiResponse({
    status: 404,
    description: 'Forum not found or not in the caller’s audience',
  })
  @ApiResponse({
    status: 503,
    description: 'Release authority unavailable (disabled operation)',
  })
  topics(
    @Param('forumId', ParseUUIDPipe) forumId: string,
    @Query() query: LmsDiscussionTopicListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsDiscussionTopicPageDto> {
    return this.reads.topics(lmsDiscussionActor(req), forumId, query);
  }
}
