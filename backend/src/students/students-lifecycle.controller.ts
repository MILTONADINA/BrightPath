import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StudentsService } from './students.service';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyProgressionReleaseGuard } from '../enrollments/legacy-progression-release.guard';
import {
  requestSchoolScope,
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from '../common/guards/school-scoped-resource.guards';
import {
  ApiConflictState,
  ApiStudentScopeResponses,
} from '../common/decorators/api-student-scope-responses.decorator';

/**
 * Student record update / status / delete (split from StudentsController).
 * operationIds keep the `StudentsController_` names the published contract and
 * the response-schema ratchet baseline already use; the split must not rename
 * generated client methods.
 */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsLifecycleController {
  constructor(private readonly studentsService: StudentsService) {}

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update a student record',
    operationId: 'StudentsController_update',
  })
  @ApiStudentScopeResponses('Student updated')
  @ApiConflictState('another student already has this admission number')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStudentDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.update(
      id,
      data,
      req.user.sub,
      requestSchoolScope(req),
    );
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @UseGuards(LegacyProgressionReleaseGuard, StudentSchoolScopeGuard)
  @ApiOperation({
    summary: 'Update a student status',
    operationId: 'StudentsController_updateStatus',
  })
  @ApiStudentScopeResponses('Student status updated')
  @ApiConflictState()
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentStatusDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.updateStatus(
      id,
      dto.status,
      req.user.sub,
      studentReadScopeWhere(req),
      requireTenantId(req.user?.tenant_id),
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @UseGuards(StudentSchoolScopeGuard)
  @ApiOperation({
    summary: 'Delete a student record',
    operationId: 'StudentsController_remove',
  })
  @ApiStudentScopeResponses('Student deleted')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.remove(
      id,
      req.user.sub,
      studentReadScopeWhere(req),
      requireTenantId(req.user?.tenant_id),
    );
  }
}
