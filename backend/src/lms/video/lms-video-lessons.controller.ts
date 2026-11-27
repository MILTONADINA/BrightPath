import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from '../lms-access-roles';
import {
  LmsVideoLessonsJoinDto,
  LmsVideoLessonsJoinHandoffResponseDto,
  LmsVideoLessonsLessonResponseDto,
  LmsVideoLessonsListQueryDto,
  LmsVideoLessonsPageResponseDto,
  LmsVideoLessonsScheduleDto,
} from './dto/lms-video-lessons.dto';
import {
  LmsVideoIdempotencyKeyGuard,
  LmsVideoOperation,
  LmsVideoOperationGuard,
  lmsVideoActor,
  readIdempotencyKey,
} from './lms-video-lessons.helper';
import { LmsVideoLessonsService } from './lms-video-lessons.service';

/** Shared PostgresThrottlerStorage tiers (SECURITY_SPEC 1.2); LB-34 calibrates. */
const VIDEO_THROTTLE = {
  short: { limit: 5, ttl: 1_000 },
  medium: { limit: 30, ttl: 10_000 },
  long: { limit: 120, ttl: 60_000 },
};

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Bound with the body intent_id to the request digest.',
};

/**
 * FR-002 / US-72.2 live lesson scheduling and personal joins. Every route
 * denies before any domain read unless the signed release profile lists its
 * video operation (none in release 1). Mutations skip the global response
 * cache: scheduling replays the CURRENT reconciliation state from its durable
 * intent, and a join handoff must never be stored in plain text.
 */
@ApiTags('LMS Video')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/lessons')
@UseGuards(SupabaseGuard, RolesGuard, LmsVideoOperationGuard)
export class LmsVideoLessonsController {
  constructor(private readonly service: LmsVideoLessonsService) {}

  @Post()
  @HttpCode(201)
  @SkipIdempotency()
  @Throttle(VIDEO_THROTTLE)
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
  @LmsVideoOperation('schedule')
  @UseGuards(LmsVideoIdempotencyKeyGuard)
  @ApiOperation({
    summary: 'Schedule a live lesson (one provider room per lesson version)',
  })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiCreatedResponse({ type: LmsVideoLessonsLessonResponseDto })
  schedule(
    @Body() dto: LmsVideoLessonsScheduleDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsVideoLessonsLessonResponseDto> {
    return this.service.schedule(
      lmsVideoActor(req),
      readIdempotencyKey(req) as string,
      dto,
    );
  }

  @Get()
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
  @LmsVideoOperation('schedule')
  @ApiOperation({
    summary: 'List lessons the caller currently teaches (keyset, max 100)',
  })
  @ApiOkResponse({ type: LmsVideoLessonsPageResponseDto })
  list(
    @Query() query: LmsVideoLessonsListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsVideoLessonsPageResponseDto> {
    return this.service.list(lmsVideoActor(req), query);
  }

  @Post(':id/join')
  @HttpCode(201)
  @SkipIdempotency()
  @Throttle(VIDEO_THROTTLE)
  @Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES, UserRole.STUDENT)
  @LmsVideoOperation('join')
  @UseGuards(LmsVideoIdempotencyKeyGuard)
  @ApiOperation({
    summary: 'Obtain a personal, short-lived, single-use join handoff',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiCreatedResponse({ type: LmsVideoLessonsJoinHandoffResponseDto })
  join(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsVideoLessonsJoinDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsVideoLessonsJoinHandoffResponseDto> {
    return this.service.join(lmsVideoActor(req), id, dto);
  }
}
