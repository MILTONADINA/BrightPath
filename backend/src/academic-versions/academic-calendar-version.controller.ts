import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import {
  ACADEMIC_VERSION_PUBLISH_ROLES,
  ACADEMIC_VERSION_READ_ROLES,
} from './academic-version-common.helper';
import {
  RecordBoundaryCalendarDraftDto,
  RecordBoundaryCalendarListQueryDto,
  RecordBoundaryCalendarPublishDto,
  RecordBoundaryCalendarViewDto,
} from './dto/record-boundary-calendar.dto';

/** School calendar versions (BP-ACADEMIC-CALENDAR-001, FR-003, FR-004). */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/calendars')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicCalendarVersionController {
  constructor(private readonly calendars: AcademicCalendarVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'Draft a calendar version for an academic year (idempotent by intent_id)' })
  @ApiResponse({ status: 201, type: RecordBoundaryCalendarViewDto })
  @ApiResponse({
    status: 422,
    description: 'ACADEMIC_CALENDAR_DRAFT_INVALID with every draft error in details.errors',
  })
  @ApiResponse({
    status: 409,
    description:
      'ACADEMIC_VERSION_INTENT_REUSED, ACADEMIC_VERSION_STALE or ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
  })
  createDraft(@Req() req: RoleScopedRequest, @Body() dto: RecordBoundaryCalendarDraftDto) {
    return this.calendars.createDraft(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Get()
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({ summary: 'Version history of one academic year, newest first (max 100 per page)' })
  @ApiOkResponse({ description: 'Page of calendar versions with their terms' })
  list(@Req() req: RoleScopedRequest, @Query() query: RecordBoundaryCalendarListQueryDto) {
    return this.calendars.list(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get(':id/validation')
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({ summary: 'Draft errors of a calendar version, as the editor sees them' })
  @ApiOkResponse({ description: 'Every current validation error; empty when publishable' })
  validation(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.calendars.validation(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
    );
  }

  @Post(':id/publish')
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({
    summary: 'Deliberately publish a validated draft, superseding the reviewed published version',
  })
  @ApiResponse({ status: 201, type: RecordBoundaryCalendarViewDto })
  @ApiResponse({ status: 422, description: 'ACADEMIC_CALENDAR_DRAFT_INVALID' })
  @ApiResponse({
    status: 409,
    description: 'ACADEMIC_CALENDAR_NOT_DRAFT or ACADEMIC_VERSION_STALE (another version was published)',
  })
  publish(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordBoundaryCalendarPublishDto,
  ) {
    return this.calendars.publish(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }
}
