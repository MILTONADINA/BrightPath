import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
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

@ApiTags('Medical Records')
@ApiBearerAuth('supabase-jwt')
@Controller('medical-records')
@UseGuards(SupabaseGuard, RolesGuard)
export class MedicalRecordsController {
  constructor(
    private readonly service: MedicalRecordsService,
    private readonly auditService: AuditService,
  ) {}

  // R70/R78: AWAITED medical-PII trail for READS *and* WRITES — see
  // medical-records-audit.helper.ts. Values never enter the audit row.
  private get audit() {
    return medicalAudit(this.auditService);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a medical record for a student' })
  @ApiResponse({ status: 201, description: 'Medical record created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async create(@Body() createDto: CreateMedicalRecordDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      throw new ForbiddenException('Missing tenant context');
    }
    createDto.tenant_id = tenantId;
    const created = await this.service.create(createDto);
    await this.audit.write(req, 'CREATE', createDto.student_id, createDto);
    return created;
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all medical records for the tenant' })
  @ApiResponse({ status: 200, description: 'List of medical records' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async findAll(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.audit.read(req, 'tenant-wide-list');
    return this.service.findAll(tenantId);
  }

  @Get('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get medical records for a specific student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Student medical records returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.audit.read(req, 'full-record', studentId);
    return this.service.findByStudent(studentId, tenantId);
  }

  @Get('emergency/:studentId')
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get emergency medical info for a student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Emergency info returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getEmergencyInfo(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.audit.read(req, 'emergency-info', studentId);
    return this.service.getEmergencyInfo(studentId, tenantId);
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
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const updated = await this.service.update(studentId, tenantId, updateDto);
    await this.audit.write(req, 'UPDATE', studentId, updateDto);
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
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // student_medical_records has NO deleted_at column (schema.prisma:4487-4511)
    // so this destroys the row. Snapshot it and write the audit trail BEFORE the
    // destroy — afterwards there is nothing left to describe what was lost.
    const existing = await this.service.findByStudent(studentId, tenantId);
    await this.audit.write(req, 'DELETE', studentId, existing);
    return this.service.remove(studentId, tenantId);
  }
}
