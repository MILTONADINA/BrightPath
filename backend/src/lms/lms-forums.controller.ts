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
  LmsDiscussionLegacyPostDto,
  LmsDiscussionLegacyPostReceiptDto,
} from './dto/create-forum-post.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsForumsLegacyBridge } from './lms-forums-legacy-bridge.helper';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';

/**
 * Legacy forum routes, migrated by feature 67. The legacy forum create
 * (POST /lms/forums) duplicated the feature 68 draft-forum route and was
 * removed: feature 68 says the legacy create "may not remain a second write
 * path" (see lms-forum-route-merge.helper.ts). The post route is no longer a direct write: it is the reply transition,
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
