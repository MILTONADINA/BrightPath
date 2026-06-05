import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicVisitsService } from './clinic-visits.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';

const CLINIC_ROLES = [UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL];

@ApiTags('Clinic Visits')
@ApiBearerAuth('supabase-jwt')
@Controller('clinic-visits')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicVisitsController {
  constructor(
    private readonly service: ClinicVisitsService,
    private readonly auditService: AuditService,
  ) {}

  private tenantOrThrow(req: Request): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return tenantId;
  }

  /** Log access to children's clinic PII (GDPR/data-privacy access trail). */
  private auditRead(req: Request, scope: string, studentId?: string): void {
    this.auditService.log({
      tenantId: req.user?.tenant_id ?? '',
      userId: req.user?.sub ?? '',
      action: 'READ',
      resourceType: 'ClinicVisit',
      resourceId: studentId,
      changes: { scope },
    });
  }

  @Post()
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: 'Log a clinic visit' })
  @ApiResponse({ status: 201, description: 'Clinic visit created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(@Body() dto: CreateClinicVisitDto, @Req() req: Request) {
    return this.service.create(this.tenantOrThrow(req), dto);
  }

  @Get()
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: 'List clinic visits for the tenant (filterable)' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'startDate', required: false, example: '2026-06-01' })
  @ApiQuery({ name: 'endDate', required: false, example: '2026-06-30' })
  @ApiQuery({ name: 'attendedBy', required: false })
  @ApiResponse({ status: 200, description: 'List of clinic visits' })
  findAll(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('attendedBy') attendedBy?: string,
  ) {
    const tenantId = this.tenantOrThrow(req);
    this.auditRead(req, 'tenant-list');
    return this.service.findAll(tenantId, {
      studentId,
      startDate,
      endDate,
      attendedBy,
    });
  }

  @Get('statistics')
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: 'Aggregate clinic-visit statistics' })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiResponse({ status: 200, description: 'Statistics returned' })
  statistics(
    @Req() req: Request,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getStatistics(this.tenantOrThrow(req), startDate, endDate);
  }

  @Get('student/:studentId')
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: "A student's clinic-visit history" })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Student clinic history' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = this.tenantOrThrow(req);
    this.auditRead(req, 'student-history', studentId);
    return this.service.findByStudent(tenantId, studentId);
  }

  @Patch(':id')
  @Roles(...CLINIC_ROLES)
  @ApiOperation({ summary: 'Update a clinic visit' })
  @ApiParam({ name: 'id', description: 'Clinic visit UUID' })
  @ApiResponse({ status: 200, description: 'Clinic visit updated' })
  @ApiResponse({ status: 404, description: 'Not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClinicVisitDto,
    @Req() req: Request,
  ) {
    return this.service.update(this.tenantOrThrow(req), id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a clinic visit' })
  @ApiParam({ name: 'id', description: 'Clinic visit UUID' })
  @ApiResponse({ status: 200, description: 'Clinic visit deleted' })
  @ApiResponse({ status: 404, description: 'Not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.service.remove(this.tenantOrThrow(req), id);
  }
}
