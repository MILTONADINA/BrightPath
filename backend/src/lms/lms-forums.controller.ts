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
import { CreateDiscussionForumDto } from './dto/create-discussion-forum.dto';
import { CreateForumPostDto } from './dto/create-forum-post.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/** Staff who may open a discussion forum. */
const FORUM_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.TEACHER,
] as const;

/** Anyone who may participate in a forum (staff + students). */
const POST_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.TEACHER,
  UserRole.STUDENT,
] as const;

/**
 * LmsForumsController — create discussion forums and forum posts. Split into
 * its own file (150-line ceiling). tenant_id/created_by/author_id ALWAYS come
 * from the JWT subject, never the request body.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsForumsController {
  constructor(private readonly service: LmsForumsService) {}

  @Post('forums')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...FORUM_ROLES)
  @ApiOperation({ summary: 'Create a discussion forum' })
  @ApiResponse({ status: 201, description: 'Forum created' })
  createForum(
    @Body() dto: CreateDiscussionForumDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createForum(req.user.sub, dto);
  }

  @Post('forums/:forumId/posts')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...POST_ROLES)
  @ApiOperation({ summary: 'Create a post in a discussion forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Post created' })
  createPost(
    @Param('forumId', ParseUUIDPipe) forumId: string,
    @Body() dto: CreateForumPostDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createPost(req.user.sub, forumId, dto);
  }
}
