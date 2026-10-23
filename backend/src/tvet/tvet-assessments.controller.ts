// prettier-ignore
import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req, ParseUUIDPipe } from '@nestjs/common';
// prettier-ignore
import { ApiTags, ApiOperation, ApiParam, ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TvetService } from './tvet.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
// prettier-ignore
import { resolveAssessorStaffId, requireAssessorStaffId } from './tvet-assessment-ownership';
// prettier-ignore
import { CreateCompetencyAssessmentDto, UpdateCompetencyAssessmentDto, AssessmentsQueryDto } from './dto/tvet.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetAssessmentsController {
  constructor(
    private readonly tvetService: TvetService,
    private readonly prisma: PrismaService,
  ) {}
  @Post('assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Create a competency assessment' })
  async createAssessment(
    @Body() dto: CreateCompetencyAssessmentDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // prettier-ignore
    const assessorId = await requireAssessorStaffId(this.prisma, requireActorId(req.user?.sub), tenantId);
    // prettier-ignore
    const roles = (req as Request & { authorizedRoles?: string[] }).authorizedRoles ?? req.userRoles;
    // prettier-ignore
    return this.tvetService.createCompetencyAssessment(
      { ...dto, tenant_id: tenantId, assessor_id: assessorId },
      { userId: assessorId, actorUserId: requireActorId(req.user?.sub), roles },
    );
  }

  @Get('assessments')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.INSTRUCTOR,
  )
  @ApiOperation({ summary: 'List competency assessments' })
  async findAssessments(
    @Req() req: Request,
    @Query() query: AssessmentsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const roles =
      (req as Request & { authorizedRoles?: string[] }).authorizedRoles ??
      req.userRoles;
    const staffId = await resolveAssessorStaffId(
      this.prisma,
      requireActorId(req.user?.sub),
      tenantId,
    );
    return this.tvetService.findCompetencyAssessments(
      tenantId,
      {
        ...query,
        fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
        toDate: query.toDate ? new Date(query.toDate) : undefined,
      },
      {
        userId: staffId ?? requireActorId(req.user?.sub),
        actorUserId: requireActorId(req.user?.sub),
        roles,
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
    const staffId = await resolveAssessorStaffId(this.prisma, requireActorId(req.user?.sub), requireTenantId(req.user?.tenant_id));
    // prettier-ignore
    const roles = (req as Request & { authorizedRoles?: string[] }).authorizedRoles ?? req.userRoles;
    // prettier-ignore
    return this.tvetService.updateCompetencyAssessment(
      id,
      dto,
      requireTenantId(req.user?.tenant_id),
      {
        userId: staffId ?? requireActorId(req.user?.sub),
        actorUserId: requireActorId(req.user?.sub),
        roles,
      },
    );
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
      requireTenantId(req.user?.tenant_id),
      {
        userId: requireActorId(req.user?.sub),
        actorUserId: requireActorId(req.user?.sub),
        roles: req.userRoles,
      },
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
      requireTenantId(req.user?.tenant_id),
      programId,
      requireActorId(req.user?.sub),
    );
  }
}
