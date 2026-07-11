import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityRegistrarController {
  constructor(private readonly universityService: UniversityService) {}

  // Registrar Dashboard
  @Get('registrar/stats')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get registrar dashboard statistics' })
  @ApiResponse({
    status: 200,
    description: 'Registrar stats returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRegistrarStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getRegistrarStats(tenantId);
  }

  @Get('registrar/students')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get recently enrolled students' })
  @ApiResponse({
    status: 200,
    description: 'Recent students returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRecentStudents(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getRecentStudents(tenantId);
  }

  @Get('registrar/transcripts')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get transcript requests' })
  @ApiResponse({
    status: 200,
    description: 'Transcript requests returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTranscriptRequests(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getTranscriptRequests(tenantId);
  }

  // Lecturer Dashboard
  @Get('lecturer/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.SENIOR_LECTURER,
    UserRole.LECTURER,
    UserRole.ASSISTANT_LECTURER,
  )
  @ApiOperation({ summary: 'Get lecturer dashboard statistics' })
  @ApiResponse({
    status: 200,
    description: 'Lecturer stats returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLecturerStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getLecturerStats(
      tenantId,
      req.user?.sub || '',
    );
  }

  @Get('lecturer/courses')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.SENIOR_LECTURER,
    UserRole.LECTURER,
    UserRole.ASSISTANT_LECTURER,
  )
  @ApiOperation({ summary: 'Get courses assigned to the lecturer' })
  @ApiResponse({
    status: 200,
    description: 'Lecturer courses returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLecturerCourses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getLecturerCourses(
      tenantId,
      req.user?.sub || '',
    );
  }
}
