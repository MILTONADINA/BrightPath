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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';

@ApiTags('Departments')
@ApiBearerAuth('supabase-jwt')
@Controller('departments')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @ApiOperation({ summary: 'Create department' })
  @ApiResponse({ status: 201, description: 'Create department' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a department' })
  @ApiResponse({ status: 201, description: 'Department created' })
  create(@Body() dto: CreateDepartmentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.departmentsService.create(dto, tenantId);
  }

  @Get()
  @ApiOperation({ summary: 'List all departments' })
  findAll(@Query('schoolId') schoolId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.departmentsService.findAll(tenantId, schoolId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a department by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.departmentsService.findOne(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDepartmentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.departmentsService.update(id, dto, tenantId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a department' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.departmentsService.remove(id, tenantId);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get department statistics' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getStats(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.departmentsService.getStats(id, tenantId);
  }
}
