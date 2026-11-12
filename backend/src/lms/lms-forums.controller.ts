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
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LmsForumsService } from './lms-forums.service';
import {
  LmsDiscussionForumCreateDto,
  LmsDiscussionForumViewDto,
} from './dto/create-forum.dto';
import {
  LmsDiscussionLegacyPostDto,
  LmsDiscussionLegacyPostReceiptDto,
} from './dto/create-forum-post.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsForumsLegacyBridge } from './lms-forums-legacy-bridge.helper';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';

/**
 * Legacy forum routes, migrated by feature 67. Forum create keeps its current
 * role-row gate (no forum-create capability exists yet) but no longer accepts
 * a client lock flag and writes only inside the class's tenant and school.
 * The post route is no longer a direct write: it is the reply transition,
 * gated by the exact reply capability (a role label grants nothing) and
 * answered with the idempotent reply receipt. tenant_id/author come from the
 * session, never the body.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
// BPB-LMS-CONTENT: the tenant's release profile must enable the discussion
// capability; feature 67 then applies per-route role/capability guards.
@UseGuards(SupabaseGuard, LmsCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsForumsController {
  constructor(
    private readonly service: LmsForumsService,
    private readonly bridge: LmsForumsLegacyBridge,
  ) {}

  @Post('forums')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(RolesGuard)
  @Roles(...LMS_FORUM_AUTHOR_ROLES)
  @ApiOperation({
    summary: 'Create a discussion forum in one class (unlocked on create)',
  })
  @ApiResponse({
    status: 201,
    description: 'Forum created',
    type: LmsDiscussionForumViewDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid body (is_locked refused)' })
  @ApiResponse({ status: 403, description: 'Reference or school not allowed' })
  createForum(
    @Body() dto: LmsDiscussionForumCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createForum(
      req.user.sub,
      dto,
      req.authorizedRoleRows ?? [],
    );
  }

  @Post('forums/:forumId/posts')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(LmsDiscussionCapabilityGuard)
  @RequiresLmsDiscussionCapability(CAP.REPLY)
  @ApiOperation({
    summary: 'Legacy post: a reply transition with an idempotent receipt',
  })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description: 'Reply receipt',
    type: LmsDiscussionLegacyPostReceiptDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Capability, audience or block refusal; or not enabled',
  })
  @ApiResponse({ status: 404, description: 'Parent not found' })
  @ApiResponse({
    status: 422,
    description: 'Thread locked or parent not in this thread',
  })
  createPost(
    @Param('forumId', ParseUUIDPipe) forumId: string,
    @Body() dto: LmsDiscussionLegacyPostDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.bridge.createPost(lmsDiscussionActor(req), forumId, dto);
  }
}
