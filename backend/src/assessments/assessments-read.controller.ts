import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AssessmentsService } from './assessments.service';
import { AssessmentStatisticsResponseDto } from './dto/assessment-statistics-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
const ASSESSMENT_READ_ROLES = [
  UserRole.TEACHER,
  UserRole.CLASS_TEACHER,
  UserRole.ADMIN,
  UserRole.HOD,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.EXAM_OFFICER,
];
@ApiTags('Assessments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsReadController {
  constructor(private readonly assessmentsService: AssessmentsService) {}
  @Get()
  @Roles(...ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'List all assessments with optional filters' })
  @ApiResponse({
    status: 200,
    description: 'Assessments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    // classId/termId/subjectId map to uuid filter columns (class_section_id/
    // term_id/subject_id); optional UUID pipes 400 a malformed value instead of
    // 500ing in Prisma. status is a free enum string, left unvalidated here.
    @Query('classId', new ParseUUIDPipe({ optional: true })) classId: string,
    @Query('termId', new ParseUUIDPipe({ optional: true })) termId: string,
    @Query('subjectId', new ParseUUIDPipe({ optional: true }))
    subjectId: string,
    @Query('status') status: string,
    // Free-form assessment category (exam/quiz/homework…); the AssessmentsManager
    // Type dropdown forwards this and it filters assessments.type server-side.
    @Query('type') type: string,
    @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit: number,
    @Query('after') after: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.findAll(
      tenantId,
      {
        classId,
        termId,
        subjectId,
        status,
        type,
        limit,
        after,
      },
      this.caller(req),
    );
  }
  @Get(':id')
  @Roles(...ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get a single assessment by ID' })
  @ApiResponse({ status: 200, description: 'Assessment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.findOne(id, tenantId, this.caller(req));
  }

  @Get(':id/statistics')
  @Roles(...ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get assessment statistics' })
  @ApiResponse({
    status: 200,
    description: 'Assessment statistics returned successfully',
    type: AssessmentStatisticsResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  getStatistics(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.getStatistics(
      id,
      tenantId,
      this.caller(req),
    );
  }

  @Get(':id/grades')
  @Roles(...ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get grades for an assessment' })
  @ApiResponse({
    status: 200,
    description: 'Assessment grades returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  findGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit: number,
    @Query('after') after: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.findGrades(
      id,
      tenantId,
      this.caller(req),
      limit,
      after,
    );
  }

  private caller(req: AuthenticatedRequest) {
    return {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles ?? [],
    };
  }
}
