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
import { CreateDepartmentDto, UpdateDepartmentDto } from './dto/department.dto';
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
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityDepartmentsController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('departments')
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
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new department' })
  @ApiResponse({ status: 201, description: 'Department created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async createDepartment(
    @Req() req: RoleScopedRequest,
    @Body() data: CreateDepartmentDto,
  ) {
    return this.universityService.createDepartment(
      universityAuthorizationContext(req),
      data,
    );
  }

  @Patch('departments/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a department' })
  @ApiResponse({ status: 200, description: 'Department updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async updateDepartment(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDepartmentDto,
  ) {
    return this.universityService.updateDepartment(
      universityAuthorizationContext(req),
      id,
      data,
    );
  }

  @Delete('departments/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a department' })
  @ApiResponse({ status: 200, description: 'Department deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async deleteDepartment(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.deleteDepartment(
      universityAuthorizationContext(req),
      id,
    );
  }
}
