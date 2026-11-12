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
import { CreateForumPostDto } from './dto/create-forum-post.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';

/** Anyone who may participate in a forum (staff + students). */
const POST_ROLES = [...LMS_FORUM_AUTHOR_ROLES, UserRole.STUDENT] as const;

/**
 * LmsForumsController - the legacy forum-post route. Feature 68 replaces it
 * with versioned topics (POST /lms/forums/:forumId/topics) and replies
 * (POST /lms/topics/:topicId/replies), so it may not remain a second write
 * path: the service refuses it deny-by-default with OPERATION.NOT_PERMITTED
 * before any read. The route stays registered so callers get a typed refusal.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsForumsController {
  constructor(private readonly service: LmsForumsService) {}

  @Post('forums/:forumId/posts')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...POST_ROLES)
  @ApiOperation({
    summary: 'Legacy forum post (disabled; use topics and replies)',
    deprecated: true,
  })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description: 'Never returned while the legacy write path is disabled',
  })
  @ApiResponse({
    status: 403,
    description: 'OPERATION.NOT_PERMITTED: replaced by topics and replies',
  })
  createPost(
    @Param('forumId', ParseUUIDPipe) forumId: string,
    @Body() dto: CreateForumPostDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createPost(
      req.user.sub,
      forumId,
      dto,
      req.authorizedRoleRows ?? [],
    );
  }
}
