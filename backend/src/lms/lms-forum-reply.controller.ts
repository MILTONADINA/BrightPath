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
  LmsForumEndorseDto,
  LmsForumReplyStateDto,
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
  'LMS.REPLY.TRANSITION_INVALID, LMS.FORUM.VERSION_CONFLICT or ' +
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

/**
 * Endorsement transitions (BP-BLUEPRINT-0652-001) on one exact reply version.
 * They need the distinct lms.reply.endorse capability; a teacher title alone
 * is refused. Safeguarding reveal has no route (LB-07/LB-08 unapproved).
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/replies')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@Roles(...LMS_FORUM_AUTHOR_ROLES)
@RequireLmsCapability('discussion')
export class LmsForumReplyController {
  constructor(private readonly service: LmsForumTopicService) {}

  @Post(':replyId/endorse')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Endorse an exact reply version' })
  @ApiParam({ name: 'replyId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumReplyStateDto })
  @ApiResponse({ status: 403, description: 'AUTH.CAPABILITY.REQUIRED' })
  @ApiResponse({ status: 409, description: CONFLICTS })
  endorse(
    @Param('replyId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumEndorseDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.endorsement(forumActorOf(req), 'endorse', id, dto);
  }

  @Post(':replyId/endorse/revoke')
  @HttpCode(HttpStatus.OK)
  @Throttle(FORUM_TRANSITION_THROTTLE)
  @ApiHeader(FORUM_IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Revoke the endorsement of a reply version' })
  @ApiParam({ name: 'replyId', format: 'uuid' })
  @ApiResponse({ status: 200, type: LmsForumReplyStateDto })
  @ApiResponse({ status: 403, description: 'AUTH.CAPABILITY.REQUIRED' })
  @ApiResponse({ status: 409, description: CONFLICTS })
  revokeEndorsement(
    @Param('replyId', ParseUUIDPipe) id: string,
    @Body() dto: LmsForumEndorseDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.endorsement(
      forumActorOf(req),
      'revoke_endorsement',
      id,
      dto,
    );
  }
}
