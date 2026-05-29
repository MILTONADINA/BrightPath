import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AssessmentsService } from './assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

@ApiTags('Assessments')
@ApiBearerAuth('supabase-jwt')
@Controller('assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsReadController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Get()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'List all assessments with optional filters' })
  @ApiResponse({
    status: 200,
    description: 'Assessments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    @Query('classId') classId: string,
    @Query('termId') termId: string,
    @Query('subjectId') subjectId: string,
    @Query('status') status: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.assessmentsService.findAll(tenantId, {
      classId,
      termId,
      subjectId,
      status,
    });
  }

  @Get(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get a single assessment by ID' })
  @ApiResponse({ status: 200, description: 'Assessment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.assessmentsService.findOne(id, tenantId);
  }

  @Get(':id/statistics')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get assessment statistics' })
  @ApiResponse({
    status: 200,
    description: 'Assessment statistics returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  getStatistics(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.assessmentsService.getStatistics(id, tenantId);
  }

  @Get(':id/grades')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get grades for an assessment' })
  @ApiResponse({
    status: 200,
    description: 'Assessment grades returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  findGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.assessmentsService.findGrades(id, tenantId);
  }
}
