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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

const DVC_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
] as const;
const DEAN_ROLES = [...DVC_ROLES, UserRole.DEAN] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityDashboardController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('vc/announcements')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get VC announcements' })
  @ApiResponse({
    status: 200,
    description: 'VC announcements returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getVCAnnouncements(@Req() req: Request) {
    return this.universityService.getVCAnnouncements(req.user?.tenant_id ?? '');
  }

  @Get('dean/stats')
  @Roles(...DEAN_ROLES)
  @ApiOperation({ summary: 'Get Dean dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Dean stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanStats(@Req() req: AuthenticatedRequest) {
    return this.universityService.getDeanStats(
      req.user.tenant_id ?? '',
      req.user.sub,
      req.userRoles ?? [],
    );
  }

  @Get('dean/departments')
  @Roles(...DEAN_ROLES)
  @ApiOperation({ summary: 'Get departments under the dean' })
  @ApiResponse({
    status: 200,
    description: 'Dean departments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanDepartments(@Req() req: AuthenticatedRequest) {
    return this.universityService.getDeanDepartments(
      req.user.tenant_id ?? '',
      req.user.sub,
      req.userRoles ?? [],
    );
  }

  @Get('dean/sections')
  @Roles(...DEAN_ROLES)
  @ApiOperation({ summary: 'Get course sections under the dean' })
  @ApiResponse({
    status: 200,
    description: 'Dean course sections returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanCourseSections(@Req() req: AuthenticatedRequest) {
    return this.universityService.getDeanCourseSections(
      req.user.tenant_id ?? '',
      req.user.sub,
      req.userRoles ?? [],
    );
  }

  @Get('dvc/stats')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get DVC dashboard statistics' })
  @ApiResponse({ status: 200, description: 'DVC stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDVCStats(@Req() req: Request) {
    return this.universityService.getDVCStats(req.user?.tenant_id ?? '');
  }

  @Get('dvc/faculties')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get faculties for DVC dashboard' })
  @ApiResponse({
    status: 200,
    description: 'DVC faculties returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDVCFaculties(@Req() req: Request) {
    return this.universityService.getDVCFaculties(req.user?.tenant_id ?? '');
  }

  @Get('dvc/thesis')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get thesis submissions' })
  @ApiResponse({
    status: 200,
    description: 'Thesis submissions returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getThesisSubmissions(@Req() req: Request) {
    return this.universityService.getThesisSubmissions(
      req.user?.tenant_id ?? '',
    );
  }

  @Get('research')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.LECTURER,
  )
  @ApiOperation({ summary: 'Get research projects' })
  @ApiResponse({
    status: 200,
    description: 'Research projects returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getResearchProjects(@Req() req: Request) {
    return this.universityService.getResearchProjects(
      req.user?.tenant_id ?? '',
    );
  }
}
