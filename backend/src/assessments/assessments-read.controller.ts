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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
import {
  AssessmentByIdRead,
  AssessmentListRead,
  AssessmentReadRoles,
} from './assessments-read-route.decorator';
import { AssessmentListQueryPipe } from './assessment-list-query.pipe';
import { readCaller } from './assessment-teacher-grant-read.helper';
import type { AssessmentListReadRequest } from './assessments-list-read.guard';
import { ApiAssessmentListPage } from './assessments-list-docs.decorator';
import { ApiAssessmentUnavailable } from './assessment-delete-responses.decorator';

@ApiTags('Assessments')
@ApiBearerAuth('supabase-jwt')
@ApiAssessmentUnavailable()
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assessments')
@UseGuards(SupabaseGuard)
export class AssessmentsReadController {
  constructor(private readonly assessmentsService: AssessmentsService) {}
  @Get()
  @AssessmentListRead()
  @ApiOperation({ summary: 'List all assessments with optional filters' })
  @ApiAssessmentListPage()
  @ApiResponse({
    status: 400,
    description: 'Malformed classId/termId/subjectId UUID, limit or cursor',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    // classId/termId/subjectId map to uuid filter columns (class_section_id/
    // term_id/subject_id); optional UUID pipes 400 a malformed value instead of
    // 500ing in Prisma. status is a free enum string, bounded in length only.
    @Query('classId', new ParseUUIDPipe({ optional: true })) classId: string,
    @Query('termId', new ParseUUIDPipe({ optional: true })) termId: string,
    @Query('subjectId', new ParseUUIDPipe({ optional: true }))
    subjectId: string,
    @Query('status', AssessmentListQueryPipe) status: string,
    // Free-form assessment category (exam/quiz/homework…); the AssessmentsManager
    // Type dropdown forwards this and it filters assessments.type server-side.
    @Query('type', AssessmentListQueryPipe) type: string,
    @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit: number,
    @Query('after', AssessmentListQueryPipe) after: string,
    @Req() req: AssessmentListReadRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    // INV-AUTHZ-046: the granted schools ride along ONLY on the grant path, so
    // the label caller's scope is the caller object it always was.
    const caller = {
      ...readCaller(req),
      grantedSchoolIds: req.assessmentsListGrantSchools,
    };
    return this.assessmentsService.findAll(
      tenantId,
      { classId, termId, subjectId, status, type, limit, after },
      caller,
    );
  }
  @Get(':id')
  @AssessmentByIdRead()
  @ApiOperation({ summary: 'Get a single assessment by ID' })
  @ApiResponse({ status: 200, description: 'Assessment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.findOne(id, tenantId, readCaller(req));
  }

  @Get(':id/statistics')
  @AssessmentReadRoles()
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
    return this.assessmentsService.getStatistics(id, tenantId, readCaller(req));
  }

  @Get(':id/grades')
  @AssessmentReadRoles()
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
      readCaller(req),
      limit,
      after,
    );
  }
}
