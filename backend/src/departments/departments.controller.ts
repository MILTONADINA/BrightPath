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
} from '@nestjs/swagger';
import { DepartmentsService } from './departments.service';
import { DepartmentsCreateDepartmentDto } from './dto/create-department.dto';
import { DepartmentsUpdateDepartmentDto } from './dto/update-department.dto';
import { BulkCreateDepartmentsDto } from './dto/bulk-create-departments.dto';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';
import { requireTenantId } from '../common/require-tenant-id';
import { ApiAssessmentReadUnavailable } from '../assessments/assessment-delete-responses.decorator';

@ApiTags('Departments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('departments')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a department' })
  @ApiResponse({ status: 201, description: 'Department created' })
  create(@Body() dto: DepartmentsCreateDepartmentDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.create(dto, tenantId);
  }

  @Post('bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Bulk-create departments (presets wizard)' })
  @ApiResponse({ status: 201, description: 'Departments created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createBulk(@Body() dto: BulkCreateDepartmentsDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.createBulk(dto.departments, tenantId);
  }

  @Get()
  @ApiOperation({ summary: 'List all departments' })
  findAll(@Query() query: DepartmentsQueryDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.findAll(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a department by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.findOne(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DepartmentsUpdateDepartmentDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.update(id, dto, tenantId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.remove(id, tenantId);
  }

  @Get(':id/stats')
  @ApiAssessmentReadUnavailable()
  @ApiOperation({ summary: 'Get department statistics' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getStats(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.departmentsService.getStats(id, tenantId);
  }
}
