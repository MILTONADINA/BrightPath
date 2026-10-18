import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { MedicalRecordsService } from './medical-records.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { medicalAudit } from './medical-records-audit.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Medical Records')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('medical-records')
@UseGuards(SupabaseGuard, RolesGuard)
export class MedicalRecordsController {
  constructor(
    private readonly service: MedicalRecordsService,
    private readonly auditService: AuditService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a medical record for a student' })
  @ApiResponse({ status: 201, description: 'Medical record created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async create(
    @Body() createDto: CreateMedicalRecordDto,
    @Req() req: Request & RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    requireActorId(req.user?.sub); // refuse before the mutation, not after it
    createDto.tenant_id = tenantId;
    const created = await this.service.create(createDto, req.organizationScope);
    await medicalAudit(this.auditService).write(
      req,
      'CREATE',
      createDto.student_id,
      createDto,
    );
    return created;
  }

  @Patch('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update medical record for a student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Medical record updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async update(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() updateDto: UpdateMedicalRecordDto,
    @Req() req: Request & RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    requireActorId(req.user?.sub); // refuse before the mutation, not after it
    const updated = await this.service.update(
      studentId,
      tenantId,
      updateDto,
      req.organizationScope,
    );
    await medicalAudit(this.auditService).write(
      req,
      'UPDATE',
      studentId,
      updateDto,
    );
    return updated;
  }

  @Delete('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete medical record for a student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Medical record deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async remove(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request & RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.remove(
      studentId,
      tenantId,
      requireActorId(req.user?.sub),
      req.organizationScope,
    );
  }
}
