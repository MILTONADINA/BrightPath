import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { APP_ROLES } from '../auth/app-roles';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryAttendancePublicationResponseDto,
  TertiaryAttendanceSessionBatchDraftDto,
  TertiaryAttendanceSessionBatchPublishDto,
  TertiaryAttendanceSessionBatchResponseDto,
} from './dto/session-batch.dto';
import { TertiaryAttendanceSessionCorrectionDto, TertiaryAttendanceSessionVersionDto } from './dto/session-correction.dto';
import {
  TertiaryAttendanceRosterQueryDto,
  TertiaryAttendanceRosterResponseDto,
  TertiaryAttendanceSessionPageDto,
  TertiaryAttendanceSessionsQueryDto,
} from './dto/session-query.dto';
import {
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceOperation,
} from './tertiary-attendance-admission.service';
import { tertiaryAttendanceActor as actorOf } from './tertiary-attendance-sessions-flow.helper';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';

/** Roles allowed past RolesGuard. A role never grants a capability (OWNER-GRANT-001 undecided). */
const STAFF = [
  APP_ROLES.ADMIN,
  APP_ROLES.REGISTRAR,
  APP_ROLES.DEAN,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
] as const;
const READERS = [...STAFF, APP_ROLES.STUDENT] as const;
const DENIAL =
  'TERTIARY_ATTENDANCE_DISABLED (operation not admitted: flag, method or capability) or school out of scope';

/**
 * FR-001..FR-005, FR-008 session routes. Guard order: SupabaseGuard ->
 * RolesGuard -> TertiaryAttendanceAdmissionGuard (denies before validation and
 * before any domain read) -> ValidationPipe -> service.
 */
@ApiTags('Tertiary Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: DENIAL })
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard)
export class TertiaryAttendanceSessionsController {
  constructor(private readonly sessions: TertiaryAttendanceSessionsService) {}

  @Post('session-batches')
  @Roles(...STAFF)
  @TertiaryAttendanceOperation('tertiary.attendance.session.publish')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Draft an immutable session batch for one offering, period and timetable version' })
  @ApiCreatedResponse({ type: TertiaryAttendanceSessionBatchResponseDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE_VERSION_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  draft(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryAttendanceSessionBatchDraftDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceSessionBatchResponseDto> {
    return this.sessions.draftBatch(actorOf(req, dto.organization_id), dto, key);
  }

  @Post('session-batches/:id/publish')
  @Roles(...STAFF)
  @TertiaryAttendanceOperation('tertiary.attendance.session.publish')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Publish a drafted batch; the prior live version is retained as superseded' })
  @ApiCreatedResponse({ type: TertiaryAttendancePublicationResponseDto })
  @ApiNotFoundResponse({ description: 'RESOURCE.NOT_FOUND (also for another school or tenant)' })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE_VERSION_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  publish(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceSessionBatchPublishDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendancePublicationResponseDto> {
    return this.sessions.publishBatch(actorOf(req, dto.organization_id), id, dto, key);
  }

  @Get('sessions')
  @Roles(...READERS)
  @TertiaryAttendanceOperation('tertiary.attendance.roster.read')
  @ApiOperation({ summary: 'List current published session versions (keyset, default 25, max 100)' })
  @ApiOkResponse({ type: TertiaryAttendanceSessionPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryAttendanceSessionsQueryDto,
  ): Promise<TertiaryAttendanceSessionPageDto> {
    return this.sessions.listSessions(actorOf(req, query.organization_id), query);
  }

  @Post('sessions/:id/corrections')
  @Roles(...STAFF)
  @TertiaryAttendanceOperation('tertiary.attendance.session.correct')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Correct or cancel a session through the approved session policy' })
  @ApiCreatedResponse({ type: TertiaryAttendanceSessionVersionDto })
  @ApiNotFoundResponse({ description: 'RESOURCE.NOT_FOUND (also for another school or tenant)' })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE_TRANSITION_INVALID' })
  correct(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceSessionCorrectionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceSessionVersionDto> {
    return this.sessions.correctSession(actorOf(req, dto.organization_id), id, dto, key);
  }

  @Get('sessions/:id/roster')
  @Roles(...STAFF)
  @TertiaryAttendanceOperation('tertiary.attendance.roster.read')
  @ApiOperation({ summary: 'Open a session roster stamped with roster and policy versions' })
  @ApiOkResponse({ type: TertiaryAttendanceRosterResponseDto })
  @ApiNotFoundResponse({ description: 'RESOURCE.NOT_FOUND (also for another school or tenant)' })
  roster(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAttendanceRosterQueryDto,
  ): Promise<TertiaryAttendanceRosterResponseDto> {
    return this.sessions.openRoster(actorOf(req, query.organization_id), id, query);
  }
}
