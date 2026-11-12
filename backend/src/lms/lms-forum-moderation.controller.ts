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
  LmsForumLifecycleViewDto,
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
 * Post-activation forum transitions (BP-BLUEPRINT-0650-001): suspend, close,
 * supersede, correct. Each needs the distinct manage capability, checked in
 * the service; every transition keeps actor, authority, base version, reason
 * and server time.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/forums')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@Roles(...LMS_FORUM_AUTHOR_ROLES)
@RequireLmsCapability('discussion')
export class LmsForumModerationController {
  constructor(private readonly service: LmsForumLifecycleService) {}

  @Post(':forumId/suspend')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Suspend an active forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 409, description: FORUM_CONFLICT_DOC })
  suspend(
    @Param('forumId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(forumActorOf(req), 'suspend', id, dto);
  }

  @Post(':forumId/close')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Close an active or suspended forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 409, description: FORUM_CONFLICT_DOC })
  close(
    @Param('forumId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(forumActorOf(req), 'close', id, dto);
  }

  @Post(':forumId/supersede')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Supersede a forum' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 409, description: FORUM_CONFLICT_DOC })
  supersede(
    @Param('forumId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(forumActorOf(req), 'supersede', id, dto);
  }

  @Post(':forumId/correct')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Record a correction without changing state' })
  @ApiParam({ name: 'forumId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumLifecycleViewDto })
  @ApiResponse({ status: 409, description: FORUM_CONFLICT_DOC })
  correct(
    @Param('forumId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(forumActorOf(req), 'correct', id, dto);
  }
}
