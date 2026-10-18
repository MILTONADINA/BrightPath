import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityService } from './university.service';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityFacultyDirectoryController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('faculties-simple')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
  )
  @ApiOperation({ summary: 'Get simplified faculty list' })
  @ApiResponse({ status: 200, description: 'Simple faculty list returned' })
  getFacultiesSimple(@Req() req: RoleScopedRequest) {
    return this.universityService.getFacultiesSimple(
      universityAuthorizationContext(req),
    );
  }

  @Get('potential-deans')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR)
  @ApiOperation({ summary: 'Get potential dean candidates' })
  @ApiResponse({ status: 200, description: 'Potential deans returned' })
  getPotentialDeans(@Req() req: RoleScopedRequest) {
    return this.universityService.getPotentialDeans(
      universityAuthorizationContext(req),
    );
  }
}
