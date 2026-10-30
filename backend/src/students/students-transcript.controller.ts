import {
  Controller,
  Get,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StudentsTranscriptService } from './students-transcript.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';

const NO_ORGANIZATION_AUTHORITY = {
  tenantWide: false,
  organizationIds: [],
};

/**
 * Students Transcript Controller
 * Read-only header/history feeds for the printable transcript page.
 */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard, StudentSchoolScopeGuard)
export class StudentsTranscriptController {
  constructor(private readonly service: StudentsTranscriptService) {}

  @Get(':id/transcript-info')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get transcript header info for a student' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Transcript header info' })
  @ApiStudentScopeResponses()
  getInfo(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.service.getInfo(
      id,
      req.user.sub,
      req.organizationScope ?? NO_ORGANIZATION_AUTHORITY,
    );
  }

  @Get(':id/transcript-history')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get grade history for a student transcript' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Transcript grade history' })
  @ApiStudentScopeResponses()
  getHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.service.getHistory(
      id,
      req.user.sub,
      req.organizationScope ?? NO_ORGANIZATION_AUTHORITY,
    );
  }
}
