import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  UseGuards,
  Req,
  Body,
  Param,
  HttpCode,
  ParseUUIDPipe,
} from '@nestjs/common';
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
import { NewFacultyDto, RenameFacultyDto } from './dto/managed-structure.dto';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';
import { structureContext } from './university-course-actor';
import { facultyReplay } from './university-structure-replay.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const BROAD_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
  UserRole.REGISTRAR,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.LECTURER,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard)
export class UniversityFacultyController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('faculties')
  @UseGuards(RolesGuard)
  @Roles(...BROAD_ROLES)
  @ApiOperation({ summary: 'List all faculties' })
  @ApiResponse({ status: 200, description: 'Faculties returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFaculties(@Req() req: RoleScopedRequest) {
    return this.universityService.getFaculties(
      universityAuthorizationContext(req),
    );
  }

  @Get('faculties/:id')
  @UseGuards(RolesGuard)
  @Roles(...BROAD_ROLES)
  @ApiOperation({ summary: 'Get a faculty by ID' })
  @ApiResponse({ status: 200, description: 'Faculty returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async getFacultyById(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.getFacultyById(
      universityAuthorizationContext(req),
      id,
    );
  }

  @Post('faculties')
  @ReplayedThrough(facultyReplay)
  @UseGuards(UniversityCourseCatalogueGuard)
  @CourseDuties('academic.structure.manage')
  @ApiOperation({ summary: 'Create a new faculty' })
  @ApiResponse({ status: 201, description: 'Faculty created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'School duty and second factor required',
  })
  async createFaculty(
    @Req() req: RoleScopedRequest,
    @Body() data: NewFacultyDto,
  ) {
    return this.universityService.createFaculty(structureContext(req), data);
  }

  @Patch('faculties/:id')
  @ReplayedThrough(facultyReplay)
  @UseGuards(UniversityCourseCatalogueGuard)
  @CourseDuties('academic.structure.manage')
  @ApiOperation({ summary: 'Rename a faculty' })
  @ApiResponse({ status: 200, description: 'Faculty updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'School duty and second factor required',
  })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async updateFaculty(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RenameFacultyDto,
  ) {
    const scope = structureContext(req);
    return this.universityService.updateFaculty(scope, id, data);
  }

  @Delete('faculties/:id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete a faculty' })
  @ApiResponse({ status: 200, description: 'Faculty deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async deleteFaculty(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.deleteFaculty(
      universityAuthorizationContext(req),
      id,
    );
  }

  async getFacultiesSimple(req: RoleScopedRequest) {
    return this.universityService.getFacultiesSimple(
      universityAuthorizationContext(req),
    );
  }
  async getPotentialDeans(req: RoleScopedRequest) {
    return this.universityService.getPotentialDeans(
      universityAuthorizationContext(req),
    );
  }
}
