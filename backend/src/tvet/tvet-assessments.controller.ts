// prettier-ignore
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req, ParseUUIDPipe, BadRequestException } from '@nestjs/common';
// prettier-ignore
import { ApiTags, ApiOperation, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { TvetService } from './tvet.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { TvetIndustryFacade } from './tvet-industry.facade';
// prettier-ignore
import { resolveAssessorStaffId, requireAssessorStaffId } from './tvet-assessment-ownership';
// prettier-ignore
import { CreateCompetencyAssessmentDto, UpdateCompetencyAssessmentDto, AssessmentsQueryDto } from './dto/tvet.dto';

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetAssessmentsController {
  constructor(
    private readonly tvetService: TvetService,
    private readonly industry: TvetIndustryFacade,
    private readonly prisma: PrismaService,
  ) {}

  @Post('assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Create a competency assessment' })
  async createAssessment(
    @Body() dto: CreateCompetencyAssessmentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    // prettier-ignore
    const assessorId = await requireAssessorStaffId(this.prisma, req.user?.sub ?? '', tenantId);
    // prettier-ignore
    const roles = (req as Request & { authorizedRoles?: string[] }).authorizedRoles ?? req.userRoles;
    // prettier-ignore
    return this.tvetService.createCompetencyAssessment({ ...dto, tenant_id: tenantId, assessor_id: assessorId }, roles?.includes(UserRole.INSTRUCTOR) ? { userId: assessorId, roles } : undefined);
  }

  @Get('assessments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List competency assessments' })
  findAssessments(@Req() req: Request, @Query() query: AssessmentsQueryDto) {
    return this.tvetService.findCompetencyAssessments(
      req.user?.tenant_id ?? '',
      {
        ...query,
        fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
        toDate: query.toDate ? new Date(query.toDate) : undefined,
      },
    );
  }

  @Patch('assessments/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Update a competency assessment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async updateAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompetencyAssessmentDto,
    @Req() req: Request,
  ) {
    // prettier-ignore
    const staffId = await resolveAssessorStaffId(this.prisma, req.user?.sub ?? '', req.user?.tenant_id ?? '');
    // prettier-ignore
    const roles = (req as Request & { authorizedRoles?: string[] }).authorizedRoles ?? req.userRoles;
    // prettier-ignore
    return this.tvetService.updateCompetencyAssessment(id, dto, req.user?.tenant_id ?? '', { userId: staffId ?? req.user?.sub ?? '', roles });
  }

  @Delete('assessments/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a competency assessment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.deleteCompetencyAssessment(
      id,
      req.user?.tenant_id ?? '',
    );
  }

  // ParentChildGuard: STUDENT may only read own progress (cross-family IDOR).
  @Get('students/:studentId/progress')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get student competency progress for a program' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getStudentProgress(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('programId') programId: string,
    @Req() req: Request,
  ) {
    return this.tvetService.getStudentCompetencyProgress(
      studentId,
      req.user?.tenant_id ?? '',
      programId,
    );
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get TVET statistics overview' })
  getStats(@Req() req: Request) {
    return this.industry.getTvetStats(req.user?.tenant_id ?? '');
  }

  @Get('stats/principal')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get principal-level TVET stats' })
  getPrincipalStats(@Req() req: Request) {
    return this.industry.getPrincipalStats(req.user?.tenant_id ?? '');
  }

  @Get('stats/liaison')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get liaison officer stats' })
  getLiaisonStats(@Req() req: Request) {
    return this.industry.getLiaisonStats(req.user?.tenant_id ?? '');
  }

  @Get('stats/hod')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get HOD-level TVET stats' })
  getHodStats(@Req() req: Request) {
    return this.industry.getHodStats(req.user?.tenant_id ?? '');
  }

  @Get('stats/workshop')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get workshop supervisor stats' })
  getWorkshopStats(@Req() req: Request) {
    return this.industry.getWorkshopStats(req.user?.tenant_id ?? '');
  }

  @Get('stats/pass-rates')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get competency pass rates' })
  getPassRates(@Req() req: Request) {
    return this.industry.getCompetencyPassRates(req.user?.tenant_id ?? '');
  }
}
