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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
const DVC_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
] as const;
const DEAN_ROLES = [
  ...DVC_ROLES,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
] as const;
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
  async getVCAnnouncements(@Req() req: RoleScopedRequest) {
    const context = universityAuthorizationContext(req);
    return this.universityService.getVCAnnouncements(context.tenantId);
  }

  @Get('dean/stats')
  @Roles(...DEAN_ROLES)
  @ApiOperation({ summary: 'Get Dean dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Dean stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanStats(@Req() req: RoleScopedRequest) {
    const context = universityAuthorizationContext(req);
    return this.universityService.getDeanStats(
      context.tenantId,
      context.userId,
      context.roleRows,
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
  async getDeanDepartments(@Req() req: RoleScopedRequest) {
    const context = universityAuthorizationContext(req);
    return this.universityService.getDeanDepartments(
      context.tenantId,
      context.userId,
      context.roleRows,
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
  async getDeanCourseSections(@Req() req: RoleScopedRequest) {
    const context = universityAuthorizationContext(req);
    return this.universityService.getDeanCourseSections(
      context.tenantId,
      context.userId,
      context.roleRows,
    );
  }

  @Get('dvc/stats')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get DVC dashboard statistics' })
  @ApiResponse({ status: 200, description: 'DVC stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDVCStats(@Req() req: RoleScopedRequest) {
    return this.universityService.getDVCStats(
      universityAuthorizationContext(req),
    );
  }

  @Get('dvc/faculties')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get faculties for DVC dashboard' })
  @ApiResponse({
    status: 200,
    description: 'DVC faculties returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDVCFaculties(@Req() req: RoleScopedRequest) {
    return this.universityService.getDVCFaculties(
      universityAuthorizationContext(req),
    );
  }

  @Get('dvc/thesis')
  @Roles(...DVC_ROLES)
  @ApiOperation({ summary: 'Get thesis submissions' })
  @ApiResponse({
    status: 200,
    description: 'Thesis submissions returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getThesisSubmissions(@Req() req: RoleScopedRequest) {
    return this.universityService.getThesisSubmissions(
      universityAuthorizationContext(req),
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
  async getResearchProjects(@Req() req: RoleScopedRequest) {
    return this.universityService.getResearchProjects(
      universityAuthorizationContext(req),
    );
  }
}
