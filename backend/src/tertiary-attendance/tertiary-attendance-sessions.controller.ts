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
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import * as batchDtos from './dto/session-batch.dto';
import * as correctionDtos from './dto/session-correction.dto';
import * as queryDtos from './dto/session-query.dto';
import { TertiaryAttendanceOperation } from './tertiary-attendance-admission.service';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import * as doc from './tertiary-attendance-sessions.controller.swagger';
import * as routes from './tertiary-attendance-sessions.controller.routes';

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

/**
 * FR-001..FR-005, FR-008 session routes. Guard order: SupabaseGuard ->
 * RolesGuard -> TertiaryAttendanceAdmissionGuard (denies before validation and
 * before any domain read) -> ValidationPipe -> service.
 */
@ApiTags('Tertiary Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard)
export class TertiaryAttendanceSessionsController {
  constructor(private readonly sessions: TertiaryAttendanceSessionsService) {}

  @Post('session-batches')
  @Roles(...STAFF)
  @AdmitsSchoolGrant('tertiary.attendance.session.publish')
  @TertiaryAttendanceOperation('tertiary.attendance.session.publish')
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.DRAFT_OPERATION)
  @ApiCreatedResponse(doc.DRAFT_CREATED)
  @ApiConflictResponse(doc.VERSION_CONFLICT)
  draft(
    @Req() req: RoleScopedRequest,
    @Body() dto: batchDtos.TertiaryAttendanceSessionBatchDraftDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<batchDtos.TertiaryAttendanceSessionBatchResponseDto> {
    return routes.draft(this.sessions, req, dto, key);
  }

  @Post('session-batches/:id/publish')
  @Roles(...STAFF)
  @AdmitsSchoolGrant('tertiary.attendance.session.publish')
  @TertiaryAttendanceOperation('tertiary.attendance.session.publish')
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.PUBLISH_OPERATION)
  @ApiCreatedResponse(doc.PUBLISH_CREATED)
  @ApiNotFoundResponse(doc.NOT_FOUND)
  @ApiConflictResponse(doc.VERSION_CONFLICT)
  publish(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: batchDtos.TertiaryAttendanceSessionBatchPublishDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<batchDtos.TertiaryAttendancePublicationResponseDto> {
    return routes.publish(this.sessions, req, id, dto, key);
  }

  @Get('sessions')
  @Roles(...READERS)
  @AdmitsSchoolGrant('tertiary.attendance.roster.read')
  @TertiaryAttendanceOperation('tertiary.attendance.roster.read')
  @ApiOperation(doc.LIST_OPERATION)
  @ApiOkResponse(doc.LIST_OK)
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: queryDtos.TertiaryAttendanceSessionsQueryDto,
  ): Promise<queryDtos.TertiaryAttendanceSessionPageDto> {
    return routes.list(this.sessions, req, query);
  }

  @Post('sessions/:id/corrections')
  @Roles(...STAFF)
  @AdmitsSchoolGrant('tertiary.attendance.session.correct')
  @TertiaryAttendanceOperation('tertiary.attendance.session.correct')
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.CORRECT_OPERATION)
  @ApiCreatedResponse(doc.CORRECT_CREATED)
  @ApiNotFoundResponse(doc.NOT_FOUND)
  @ApiConflictResponse(doc.CORRECT_CONFLICT)
  correct(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: correctionDtos.TertiaryAttendanceSessionCorrectionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<correctionDtos.TertiaryAttendanceSessionVersionDto> {
    return routes.correct(this.sessions, req, id, dto, key);
  }

  @Get('sessions/:id/roster')
  @Roles(...STAFF)
  @AdmitsSchoolGrant('tertiary.attendance.roster.read')
  @TertiaryAttendanceOperation('tertiary.attendance.roster.read')
  @ApiOperation(doc.ROSTER_OPERATION)
  @ApiOkResponse(doc.ROSTER_OK)
  @ApiNotFoundResponse(doc.NOT_FOUND)
  roster(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: queryDtos.TertiaryAttendanceRosterQueryDto,
  ): Promise<queryDtos.TertiaryAttendanceRosterResponseDto> {
    return routes.roster(this.sessions, req, id, query);
  }
}
