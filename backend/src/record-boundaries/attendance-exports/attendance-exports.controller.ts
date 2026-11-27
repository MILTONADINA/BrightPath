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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS as OPS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import { RecordBoundariesAttendanceExportsService } from './attendance-exports.service';
import {
  RecordBoundariesAttendanceExportDto,
  RecordBoundariesAttendanceExportRetrieveQueryDto,
  RecordBoundariesGenerateAttendanceExportDto,
} from './dto/attendance-export.dto';

/**
 * Attendance exports (FR-016). Generation and retrieval are separate
 * capabilities, both deny-by-default (OWNER-GRANT-001); generation is also
 * profile-denied (OWNER-EXPORT-001). Tenant and school are server-derived.
 */
@ApiTags('Attendance exports')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Forbidden or ATTENDANCE.EXPORT.NOT_APPROVED',
})
@ApiNotFoundResponse({
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
})
@Controller('attendance/exports')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundariesAttendanceExportsController {
  constructor(
    private readonly exports: RecordBoundariesAttendanceExportsService,
  ) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.ATTENDANCE_EXPORT_GENERATE))
  @ApiOperation({
    summary:
      'Generate an attendance export from one complete as-of cohort (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    type: RecordBoundariesAttendanceExportDto,
    description: 'Export generated (or replayed)',
  })
  @ApiConflictResponse({
    description:
      'ATTENDANCE.EXPORT.INPUT_INCOMPLETE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'ATTENDANCE.EXPORT.PERIOD_INVALID or ATTENDANCE.EXPORT.SIZE_EXCEEDED',
  })
  generate(
    @Req() req: RoleScopedRequest,
    @Body() dto: RecordBoundariesGenerateAttendanceExportDto,
  ): Promise<RecordBoundariesAttendanceExportDto> {
    return this.exports.generate(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Get(':id')
  @Roles(...recordBoundaryRoles(OPS.ATTENDANCE_EXPORT_RETRIEVE))
  @ApiOperation({
    summary:
      'Retrieve an attendance export after re-checking caller, purpose and object',
  })
  @ApiOkResponse({ type: RecordBoundariesAttendanceExportDto })
  retrieve(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordBoundariesAttendanceExportRetrieveQueryDto,
  ): Promise<RecordBoundariesAttendanceExportDto> {
    return this.exports.retrieve(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      query.purpose,
    );
  }
}
