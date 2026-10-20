import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  LECTURER_DASHBOARD_ROLES,
  REGISTRAR_DASHBOARD_ROLES,
} from './university-dashboard-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityRegistrarController {
  constructor(private readonly universityService: UniversityService) {}

  // Registrar Dashboard
  @Get('registrar/stats')
  @Roles(...REGISTRAR_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get registrar dashboard statistics' })
  @ApiResponse({
    status: 200,
    description: 'Registrar stats returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRegistrarStats(@Req() req: RoleScopedRequest) {
    return this.universityService.getRegistrarStats(
      universityAuthorizationContext(req),
    );
  }

  @Get('registrar/students')
  @Roles(...REGISTRAR_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get recently enrolled students' })
  @ApiResponse({
    status: 200,
    description: 'Recent students returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRecentStudents(@Req() req: RoleScopedRequest) {
    return this.universityService.getRecentStudents(
      universityAuthorizationContext(req),
    );
  }

  @Get('registrar/transcripts')
  @Roles(...REGISTRAR_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get transcript requests' })
  @ApiResponse({
    status: 200,
    description: 'Transcript requests returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTranscriptRequests(@Req() req: RoleScopedRequest) {
    return this.universityService.getTranscriptRequests(
      universityAuthorizationContext(req),
    );
  }

  // Lecturer Dashboard
  @Get('lecturer/stats')
  @Roles(...LECTURER_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get lecturer dashboard statistics' })
  @ApiResponse({
    status: 200,
    description: 'Lecturer stats returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLecturerStats(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.universityService.getLecturerStats(
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Get('lecturer/courses')
  @Roles(...LECTURER_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get courses assigned to the lecturer' })
  @ApiResponse({
    status: 200,
    description: 'Lecturer courses returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLecturerCourses(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.universityService.getLecturerCourses(
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
