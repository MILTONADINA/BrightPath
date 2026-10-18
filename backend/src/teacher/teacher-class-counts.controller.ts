import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TeacherClassCountsService } from './teacher-class-counts.service';
import { ClassStudentCountsDto } from './dto/class-student-counts.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';

// Extracted from TeacherClassesController (at its 150-line cap): batch
// student-count route consumed by the portal's fetchStudentCountForClasses.
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherClassCountsController {
  constructor(private readonly classCounts: TeacherClassCountsService) {}

  @Post('classes/student-count')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Batch student counts for classes' })
  @ApiResponse({
    status: 200,
    description: 'Map of class id to active enrolled-student count',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getStudentCountForClasses(
    @Request() req: AuthenticatedRequest,
    @Body() body: ClassStudentCountsDto,
  ) {
    // SECURITY: service gates non-admin teachers to their OWN classes (IDOR).
    return this.classCounts.getStudentCountForClasses(
      body.classIds,
      requireTenantId(req.tenantId),
      { userId: req.user.sub, roles: req.userRoles ?? [] },
    );
  }
}
