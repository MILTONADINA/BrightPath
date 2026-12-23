import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { DepartmentsService } from './departments.service';
import { DepartmentsCreateDepartmentDto } from './dto/create-department.dto';
import { DepartmentsUpdateDepartmentDto } from './dto/update-department.dto';
import { BulkCreateDepartmentsDto } from './dto/bulk-create-departments.dto';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ApiAssessmentReadUnavailable } from '../assessments/assessment-delete-responses.decorator';
import {
  DepartmentCapabilityGuard,
  DepartmentScopedRequest,
} from './department-capability.guard';
import {
  DepartmentReleaseProfileGuard,
  DepartmentRoute,
} from './department-release-profile.guard';
import {
  DEPARTMENT_ID_FORM,
  requireDepartmentScope,
} from './department-scope.helper';

/**
 * Feature 13 FR-002: authorized by an explicit `department.*` capability at the
 * caller's leaf scope (DepartmentCapabilityGuard), never by a class-level role
 * list. `HOD`, `PRINCIPAL` and `ADMIN` are labels, not authority (O-13-3).
 * FR-003: DepartmentReleaseProfileGuard denies an unlisted operation id first.
 * The module exposes no specialist family route (FR-001, FR-004).
 */
@ApiTags('Departments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'DEPARTMENT_CAPABILITY_REQUIRED: no grant at the caller leaf',
})
@ApiNotFoundResponse({
  description: 'Not in the caller scope, or RELEASE.OPERATION.DISABLED',
})
@Controller('departments')
@UseGuards(
  DepartmentReleaseProfileGuard,
  SupabaseGuard,
  DepartmentCapabilityGuard,
)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Post()
  @DepartmentRoute('department.create', 'department.manage')
  @ApiOperation({ summary: 'Create a department' })
  @ApiResponse({ status: 201, description: 'Department created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(
    @Body() dto: DepartmentsCreateDepartmentDto,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.create(dto, requireDepartmentScope(req));
  }

  @Post('bulk')
  @DepartmentRoute('department.bulk_create', 'department.manage')
  @ApiOperation({ summary: 'Bulk-create departments (presets wizard)' })
  @ApiResponse({ status: 201, description: 'Departments created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createBulk(
    @Body() dto: BulkCreateDepartmentsDto,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.createBulk(
      dto.departments,
      requireDepartmentScope(req),
    );
  }

  @Get()
  @DepartmentRoute('department.list', 'department.read')
  @ApiOperation({ summary: 'List departments in the caller school scope' })
  findAll(
    @Query() query: DepartmentsQueryDto,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.findAll(requireDepartmentScope(req), query);
  }

  @Get(':id')
  @DepartmentRoute('department.read', 'department.read')
  @ApiOperation({ summary: 'Get a department by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(
    @Param('id', ParseUUIDPipe, DEPARTMENT_ID_FORM) id: string,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.findOne(id, requireDepartmentScope(req));
  }

  @Patch(':id')
  @DepartmentRoute('department.update', 'department.manage')
  @ApiOperation({ summary: 'Update a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe, DEPARTMENT_ID_FORM) id: string,
    @Body() dto: DepartmentsUpdateDepartmentDto,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.update(id, dto, requireDepartmentScope(req));
  }

  @Delete(':id')
  @DepartmentRoute('department.delete', 'department.manage')
  @ApiOperation({ summary: 'Delete a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 409, description: 'Department has dependents' })
  @ApiResponse({ status: 200, description: 'OK' })
  remove(
    @Param('id', ParseUUIDPipe, DEPARTMENT_ID_FORM) id: string,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.remove(id, requireDepartmentScope(req));
  }

  @Get(':id/stats')
  @DepartmentRoute('department.stats.read', 'department.read')
  @ApiAssessmentReadUnavailable()
  @ApiOperation({ summary: 'Get department statistics' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getStats(
    @Param('id', ParseUUIDPipe, DEPARTMENT_ID_FORM) id: string,
    @Req() req: DepartmentScopedRequest,
  ) {
    return this.departmentsService.getStats(id, requireDepartmentScope(req));
  }
}
