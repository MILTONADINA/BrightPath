// prettier-ignore
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
// prettier-ignore
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ClinicVisitsService } from './clinic-visits.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
// prettier-ignore
import { ClinicVisitPageResponseDto, ClinicVisitPaginationQueryDto, ListClinicVisitsQueryDto } from './dto/list-clinic-visits-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
// prettier-ignore
import { auditClinicRead, CLINIC_ROLES, clinicScope, clinicTenantOrThrow, type ClinicRequest } from './clinic-visits-controller.helper';
import { requireActorId } from '../common/require-actor-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import { DeleteClinicVisitQueryDto } from './dto/delete-clinic-visit-query.dto';
// prettier-ignore
import { ClinicalEffectCardinality, ZERO_OR_ONE } from '../clinical-effects/clinical-effect.contract';

@ApiTags('Clinic Visits')
@ApiBearerAuth('supabase-jwt')
@Controller('clinic-visits')
// FR-009: legacy clinical routes stay denied until a release profile admits a
// per-operation clinical record; no clinical operation is enabled today.
@ReleaseOperationDisabled('clinic-visits')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicVisitsController {
  constructor(
    private readonly service: ClinicVisitsService,
    private readonly auditService: AuditService,
  ) {}

  @Post()
  @Roles(...CLINIC_ROLES)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Log a clinic visit' })
  @ApiResponse({ status: 201, description: 'Clinic visit created' })
  create(@Body() dto: CreateClinicVisitDto, @Req() req: ClinicRequest) {
    return this.service.create(
      clinicTenantOrThrow(req),
      dto,
      requireActorId(req.user?.sub),
      clinicScope(req),
    );
  }

  @Get()
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: 'List clinic visits for the tenant (filterable)' })
  @ApiOkResponse({
    description: 'Paginated list of clinic visits',
    type: ClinicVisitPageResponseDto,
  })
  async findAll(
    @Req() req: ClinicRequest,
    @Query() query: ListClinicVisitsQueryDto,
  ) {
    const tenantId = clinicTenantOrThrow(req);
    await auditClinicRead(this.auditService, req, 'tenant-list');
    const result = await this.service.findAll(
      tenantId,
      query,
      clinicScope(req),
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('statistics')
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: 'Aggregate clinic-visit statistics' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiResponse({ status: 200, description: 'Statistics returned' })
  statistics(
    @Req() req: ClinicRequest,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getStatistics(
      clinicTenantOrThrow(req),
      startDate,
      endDate,
      clinicScope(req),
    );
  }

  @Get('student/:studentId')
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: "A student's clinic-visit history" })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiOkResponse({
    description: 'Paginated student clinic history',
    type: ClinicVisitPageResponseDto,
  })
  async findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: ClinicRequest,
    @Query() query: ClinicVisitPaginationQueryDto,
  ) {
    const tenantId = clinicTenantOrThrow(req);
    await auditClinicRead(this.auditService, req, 'student-history', studentId);
    const result = await this.service.findByStudent(
      tenantId,
      studentId,
      query,
      clinicScope(req),
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Patch(':id')
  @Roles(...CLINIC_ROLES)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Update a clinic visit' })
  @ApiParam({ name: 'id', description: 'Clinic visit UUID' })
  @ApiResponse({ status: 200, description: 'Clinic visit updated' })
  @ApiResponse({ status: 404, description: 'Not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClinicVisitDto,
    @Req() req: ClinicRequest,
  ) {
    return this.service.update(
      clinicTenantOrThrow(req),
      id,
      dto,
      clinicScope(req),
      requireActorId(req.user?.sub),
    );
  }

  // prettier-ignore
  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Delete a clinic visit' })
  @ApiParam({ name: 'id', description: 'Clinic visit UUID' })
  @ApiResponse({ status: 200, description: 'Clinic visit deleted' })
  @ApiResponse({ status: 404, description: 'Not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Query() query: DeleteClinicVisitQueryDto, @Req() req: ClinicRequest) {
    return this.service.remove(clinicTenantOrThrow(req), id, query.intent_id, clinicScope(req), requireActorId(req.user?.sub));
  }
}
