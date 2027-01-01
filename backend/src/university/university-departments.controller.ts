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
  HttpStatus,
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
import {
  NewDepartmentDto,
  RenameDepartmentDto,
} from './dto/managed-structure.dto';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';
import { structureContext } from './university-course-actor';
import { departmentReplay } from './university-structure-replay.helper';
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
export class UniversityDepartmentsController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('departments')
  @UseGuards(RolesGuard)
  @Roles(...BROAD_ROLES)
  @ApiOperation({ summary: 'List all departments' })
  @ApiResponse({
    status: 200,
    description: 'Departments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDepartments(@Req() req: RoleScopedRequest) {
    return this.universityService.getDepartments(
      universityAuthorizationContext(req),
    );
  }

  @Get('departments/:id')
  @UseGuards(RolesGuard)
  @Roles(...BROAD_ROLES)
  @ApiOperation({ summary: 'Get a department by ID' })
  @ApiResponse({ status: 200, description: 'Department returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async getDepartmentById(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.getDepartmentById(
      universityAuthorizationContext(req),
      id,
    );
  }

  @Post('departments')
  @ReplayedThrough(departmentReplay)
  @UseGuards(UniversityCourseCatalogueGuard)
  @CourseDuties('academic.structure.manage')
  @ApiOperation({ summary: 'Create a new department' })
  @ApiResponse({ status: 201, description: 'Department created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'School duty and second factor required',
  })
  async createDepartment(
    @Req() req: RoleScopedRequest,
    @Body() data: NewDepartmentDto,
  ) {
    return this.universityService.createDepartment(structureContext(req), data);
  }

  @Patch('departments/:id')
  @ReplayedThrough(departmentReplay)
  @UseGuards(UniversityCourseCatalogueGuard)
  @CourseDuties('academic.structure.manage')
  @ApiOperation({ summary: 'Rename a department' })
  @ApiResponse({ status: 200, description: 'Department updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'School duty and second factor required',
  })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async updateDepartment(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RenameDepartmentDto,
  ) {
    return this.universityService.updateDepartment(
      structureContext(req),
      id,
      data,
    );
  }

  @Delete('departments/:id')
  @UseGuards(UniversityCourseCatalogueGuard)
  @CourseDuties('academic.structure.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a department' })
  @ApiResponse({ status: 200, description: 'Department deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'School duty and second factor required',
  })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async deleteDepartment(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.deleteDepartment(structureContext(req), id);
  }
}
