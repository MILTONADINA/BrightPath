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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';

/** Anyone who may participate in a forum (staff + students). */
const POST_ROLES = [...LMS_FORUM_AUTHOR_ROLES, UserRole.STUDENT] as const;

/**
 * LmsForumsController — create forum posts (forum creation lives in LmsForumLifecycleController). Split into
 * its own file (150-line ceiling). tenant_id/created_by/author_id ALWAYS come
 * from the JWT subject, never the request body.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsForumsController {
  constructor(private readonly service: LmsForumsService) {}

  @Post('forums/:forumId/posts')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...POST_ROLES)
  @ApiOperation({ summary: 'Create a post in a discussion forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Post created' })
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
