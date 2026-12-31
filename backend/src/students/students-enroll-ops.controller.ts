import { CanonicalParseUUIDPipe } from '../common/validation/canonical-uuid';
import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  HttpCode,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requestSchoolScope } from '../common/guards/school-scoped-resource.guards';
import {
  ApiBadRequestUnauthorized,
  ApiConflictState,
  ApiForbiddenRole,
  ApiUnauthorized,
} from '../common/decorators/api-student-scope-responses.decorator';
import {
  ImportStudentRecordDto,
  AssignStudentClassDto,
} from './dto/import-student-record.dto';

/**
 * Students Enroll-Ops Controller
 * CSV-import single-record creation and class (re)assignment.
 */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsEnrollOpsController {
  constructor(private readonly service: StudentsEnrollOpsService) {}

  @Post('import')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create a student from an imported record (existing profile)',
  })
  @ApiResponse({ status: 201, description: 'Student record created' })
  @ApiUnauthorized()
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  @ApiConflictState()
  importRecord(
    @Body() dto: ImportStudentRecordDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.service.importRecord(dto, req.user.sub);
  }

  @Patch(':id/class')
  @HttpCode(200)
  // This is a transfer lifecycle write: it closes every active enrollment
  // before opening the target one. The CSV-import caller is an admin workflow;
  // allowing any teacher here lets them move any tenant student between classes.
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a student (by profile id) to a class' })
  @ApiParam({ name: 'id', description: 'Profile id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student assigned to class' })
  @ApiBadRequestUnauthorized()
  @ApiForbiddenRole()
  @ApiConflictState()
  @ApiResponse({ status: 404, description: 'Student or class not found' })
  assignClass(
    @Param('id', CanonicalParseUUIDPipe) profileId: string,
    @Body() dto: AssignStudentClassDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.service.assignToClass(
      profileId,
      dto.class_id,
      req.user.sub,
      requestSchoolScope(req),
    );
  }
}
