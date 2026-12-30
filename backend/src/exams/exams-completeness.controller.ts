import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ExamsService } from './exams.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CompletenessQueryDto, MissingGradesQueryDto } from './dto/exams.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requestRoleScope } from '../common/request-identity';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
@ApiAssessmentUnavailable()
export class ExamsCompletenessController {
  constructor(private readonly examsService: ExamsService) {}

  // ============ GRADE COMPLETENESS ============

  @Get('completeness/terms')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get available terms for completeness check' })
  getTerms(@Req() req: RoleScopedRequest) {
    return this.examsService.getTerms(requireTenantId(req.user?.tenant_id));
  }

  @Get('completeness/classes')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get available classes for completeness check' })
  getClasses(@Req() req: RoleScopedRequest) {
    return this.examsService.getClasses(
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  @Get('completeness/subjects')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get available subjects for completeness check' })
  getSubjects(@Req() req: RoleScopedRequest) {
    return this.examsService.getSubjects(requireTenantId(req.user?.tenant_id));
  }

  @Get('completeness/class-sections')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get class sections for completeness check' })
  getClassSections(@Req() req: RoleScopedRequest) {
    return this.examsService.getClassSections(
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  @Get('completeness/data')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get grade completeness data for a term' })
  getGradeCompleteness(
    @Req() req: RoleScopedRequest,
    @Query() query: CompletenessQueryDto,
  ) {
    return this.examsService.getGradeCompleteness(
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      query.term_id,
    );
  }

  @Get('completeness/missing')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({
    summary: 'Get list of missing grades for an assessment/subject/class',
  })
  getMissingGrades(
    @Req() req: RoleScopedRequest,
    @Query() query: MissingGradesQueryDto,
  ) {
    return this.examsService.getMissingGrades(
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      query.assessment_id,
      query.subject_id,
      query.class_section_id,
    );
  }
}
