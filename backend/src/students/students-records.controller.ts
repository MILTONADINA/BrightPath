import { requireTenantId } from '../common/require-tenant-id';
import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ApiStudentRecordPage } from './student-records-api.decorator';
import {
  StudentAchievementPageDto,
  StudentCertificatePageDto,
} from './dto/student-record-page-response.dto';
import { StudentRecordPageQueryDto } from './dto/student-record-page-query.dto';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';

/**
 * Student record lists (certificates, achievements). Each returns one bounded
 * page in the `{ data, meta }` envelope (INV-TRUTH-004 / INV-TRUTH-022).
 */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard, StudentSchoolScopeGuard)
export class StudentsRecordsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get(':id/certificates')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get certificates for a student' })
  @ApiStudentRecordPage('Certificates page', StudentCertificatePageDto)
  getCertificates(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Query() query: StudentRecordPageQueryDto,
  ) {
    return this.studentsService.getCertificates(
      id,
      requireTenantId(req.user?.tenant_id),
      query,
    );
  }

  @Get(':id/achievements')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get achievements for a student' })
  @ApiStudentRecordPage('Achievements page', StudentAchievementPageDto)
  getAchievements(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Query() query: StudentRecordPageQueryDto,
  ) {
    return this.studentsService.getAchievements(
      id,
      requireTenantId(req.user?.tenant_id),
      query,
    );
  }
}
