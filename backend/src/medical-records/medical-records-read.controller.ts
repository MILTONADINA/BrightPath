import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { MedicalRecordsService } from './medical-records.service';
import { medicalAudit } from './medical-records-audit.helper';
import { ListMedicalRecordsQueryDto } from './dto/list-medical-records-query.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Medical Records')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('medical-records')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
export class MedicalRecordsReadController {
  constructor(
    private readonly service: MedicalRecordsService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Paginated medical-record directory' })
  async findAll(
    @Req() req: Request & RoleScopedRequest,
    @Query() query: ListMedicalRecordsQueryDto,
  ) {
    await medicalAudit(this.auditService).read(req, 'tenant-wide-list');
    return this.service.findAll(
      requireTenantId(req.user?.tenant_id),
      query,
      req.organizationScope,
    );
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Authoritative medical-record safety totals' })
  async statistics(@Req() req: Request & RoleScopedRequest) {
    await medicalAudit(this.auditService).read(req, 'tenant-wide-statistics');
    return this.service.getStatistics(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
    );
  }

  @Get('student/:studentId')
  @ApiOperation({ summary: 'Get medical records for a specific student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Student medical records returned' })
  async findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request & RoleScopedRequest,
  ) {
    requireActorId(req.user?.sub); // audit needs the actor: refuse before reading
    const record = await this.service.findByStudent(
      studentId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
    );
    await medicalAudit(this.auditService).read(req, 'full-record', studentId);
    return record;
  }

  @Get('emergency/:studentId')
  @ApiOperation({ summary: 'Get emergency medical info for a student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Emergency info returned' })
  async getEmergencyInfo(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request & RoleScopedRequest,
  ) {
    requireActorId(req.user?.sub); // audit needs the actor: refuse before reading
    const info = await this.service.getEmergencyInfo(
      studentId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
    );
    await medicalAudit(this.auditService).read(
      req,
      'emergency-info',
      studentId,
    );
    return info;
  }
}
