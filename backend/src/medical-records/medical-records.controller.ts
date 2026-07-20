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

@ApiTags('Medical Records')
@ApiBearerAuth('supabase-jwt')
@Controller('medical-records')
@UseGuards(SupabaseGuard, RolesGuard)
export class MedicalRecordsController {
  constructor(
    private readonly medicalRecordsService: MedicalRecordsService,
    private readonly auditService: AuditService,
  ) {}

  // R70: AWAITED medical-PII access log — a READ has no mutation row as evidence
  // and a fire-and-forget write is dropped when the Vercel instance freezes.
  private auditRead(req: Request, category: string, studentId?: string) {
    return this.auditService.logAwait({
      tenantId: req.user?.tenant_id ?? '',
      userId: req.user?.sub ?? '',
      action: 'READ',
      resourceType: 'MedicalRecord',
      resourceId: studentId,
      changes: { category },
    });
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a medical record for a student' })
  @ApiResponse({ status: 201, description: 'Medical record created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(@Body() createDto: CreateMedicalRecordDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      throw new ForbiddenException('Missing tenant context');
    }
    createDto.tenant_id = tenantId;
    return this.medicalRecordsService.create(createDto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all medical records for the tenant' })
  @ApiResponse({ status: 200, description: 'List of medical records' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async findAll(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.auditRead(req, 'tenant-wide-list');
    return this.medicalRecordsService.findAll(tenantId);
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
    await this.auditRead(req, 'full-record', studentId);
    return this.medicalRecordsService.findByStudent(studentId, tenantId);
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
    await this.auditRead(req, 'emergency-info', studentId);
    return this.medicalRecordsService.getEmergencyInfo(studentId, tenantId);
  }

  @Patch('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update medical record for a student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Medical record updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  update(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() updateDto: UpdateMedicalRecordDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.update(studentId, tenantId, updateDto);
  }

  @Delete('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete medical record for a student' })
  @ApiParam({ name: 'studentId', description: 'Student UUID' })
  @ApiResponse({ status: 200, description: 'Medical record deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  remove(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.remove(studentId, tenantId);
  }
}
