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
} from '@nestjs/common';
import { Request } from 'express';
import { MedicalRecordsService } from './medical-records.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { SupabaseGuard } from '../auth/supabase.guard';

@Controller('medical-records')
@UseGuards(SupabaseGuard)
export class MedicalRecordsController {
  constructor(private readonly medicalRecordsService: MedicalRecordsService) {}

  @Post()
  create(@Body() createDto: CreateMedicalRecordDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (tenantId) createDto.tenant_id = tenantId;
    return this.medicalRecordsService.create(createDto);
  }

  @Get()
  findAll(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.findAll(tenantId);
  }

  @Get('student/:studentId')
  findByStudent(@Param('studentId') studentId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.findByStudent(studentId, tenantId);
  }

  @Get('emergency/:studentId')
  getEmergencyInfo(@Param('studentId') studentId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.getEmergencyInfo(studentId, tenantId);
  }

  @Patch('student/:studentId')
  update(
    @Param('studentId') studentId: string,
    @Body() updateDto: UpdateMedicalRecordDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.update(studentId, tenantId, updateDto);
  }

  @Delete('student/:studentId')
  remove(@Param('studentId') studentId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.medicalRecordsService.remove(studentId, tenantId);
  }
}
