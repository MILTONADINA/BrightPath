import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { TvetIndustryFacade } from './tvet-industry.facade';
// prettier-ignore
import { CreateCompetencyUnitDto, UpdateCompetencyUnitDto, CompetencyUnitsQueryDto, CreateCompetencyAssessmentDto, UpdateCompetencyAssessmentDto, AssessmentsQueryDto } from './dto/tvet.dto';

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetController {
  constructor(
    private readonly tvetService: TvetService,
    private readonly industry: TvetIndustryFacade,
  ) {}

  // ========== COMPETENCY UNITS ==========
  @Post('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a competency unit' })
  createCompetencyUnit(
    @Body() dto: CreateCompetencyUnitDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createCompetencyUnit({
      ...dto,
      tenant_id: tenantId,
    } as unknown as Prisma.competency_unitsUncheckedCreateInput);
  }

  @Get('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List competency units' })
  findAllCompetencyUnits(
    @Req() req: Request,
    @Query() query: CompetencyUnitsQueryDto,
  ) {
    return this.tvetService.findAllCompetencyUnits(
      req.user?.tenant_id ?? '',
      query,
    );
  }

  @Get('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get competency unit by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.findCompetencyUnitById(
      id,
      req.user?.tenant_id ?? '',
    );
  }

  @Patch('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a competency unit' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompetencyUnitDto,
    @Req() req: Request,
  ) {
    return this.tvetService.updateCompetencyUnit(
      id,
      req.user?.tenant_id ?? '',
      dto as unknown as Prisma.competency_unitsUncheckedUpdateInput,
    );
  }

  @Delete('competency-units/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a competency unit' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.deleteCompetencyUnit(id, req.user?.tenant_id ?? '');
  }

  // ========== COMPETENCY ASSESSMENTS ==========
  @Post('assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a competency assessment' })
  createAssessment(
    @Body() dto: CreateCompetencyAssessmentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const assessorId = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createCompetencyAssessment({
      ...dto,
      tenant_id: tenantId,
      assessor_id: assessorId,
    } as unknown as Prisma.competency_assessmentsUncheckedCreateInput);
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a competency assessment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompetencyAssessmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.updateCompetencyAssessment(
      id,
      dto as unknown as Prisma.competency_assessmentsUncheckedUpdateInput,
      req.user?.tenant_id ?? '',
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
      req.user?.tenant_id ?? '',
    );
  }

  // ========== STUDENT PROGRESS ==========
  @Get('students/:studentId/progress')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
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

  // ========== STATS ==========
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
