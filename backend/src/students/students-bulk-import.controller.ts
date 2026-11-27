import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { BulkImportStudentsDto } from './dto/bulk-import-students.dto';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import {
  ApiConflictState,
  ApiForbiddenRole,
} from '../common/decorators/api-student-scope-responses.decorator';
import { runBulkStudentImport } from './students-profile-bulk-import.helper';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsBulkImportController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post('bulk-import')
  @UseGuards(FeatureEntitlementGuard)
  @RequireEntitlement('bulk_operations')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Bulk import students',
    operationId: 'StudentsProfileController_bulkImportStudents',
  })
  @ApiResponse({ status: 201, description: 'Students imported' })
  @ApiResponse({ status: 400, description: 'Invalid import payload' })
  @ApiForbiddenRole()
  @ApiConflictState()
  bulkImportStudents(
    @Body() dto: BulkImportStudentsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return runBulkStudentImport(this.studentsService, dto, req);
  }
}
