import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { AssignSubjectDto } from './dto/assign-subject.dto';
import { StaffService } from './staff.service';

import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @ApiOperation({ summary: 'Create staff member' })
  @ApiResponse({ status: 201, description: 'Create staff member' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new staff member' })
  @ApiResponse({ status: 201, description: 'Staff member created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  create(
    @Body() data: CreateStaffDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.create(
      data,
      req.user?.sub || '',
      req.user?.tenant_id,
    );
  }

  @Get('stats')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get staff statistics' })
  @ApiResponse({ status: 200, description: 'Staff statistics returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  async getStats(
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.getStats(req.user?.tenant_id ?? '');
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List all staff members with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated list of staff members' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  findAll(
    @Query()
    query: {
      page?: string;
      limit?: string;
      isTeachingStaff?: string;
      search?: string;
    },
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.findAll({
      ...query,
      tenantId: req.user?.tenant_id ?? '',
      page: query.page ? parseInt(query.page) : 1,
      limit: query.limit ? parseInt(query.limit) : 50,
      isTeachingStaff:
        query.isTeachingStaff === 'true'
          ? true
          : query.isTeachingStaff === 'false'
            ? false
            : undefined,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a staff member by ID' })
  @ApiResponse({ status: 200, description: 'Staff member details returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.findOne(id, req.user?.tenant_id ?? '');
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a staff member' })
  @ApiResponse({ status: 200, description: 'Staff member updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStaffDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.update(id, req.user?.tenant_id ?? '', data as unknown as Prisma.staffUpdateInput);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a staff member' })
  @ApiResponse({ status: 200, description: 'Staff member deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.remove(id, req.user?.tenant_id ?? '');
  }

  @Post('assignments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a subject to a staff member' })
  @ApiResponse({ status: 201, description: 'Subject assigned to staff successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  assignSubject(
    @Body() data: AssignSubjectDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.assignSubject({
      ...data,
      tenantId: req.user?.tenant_id || '',
    });
  }

  @Delete('assignments/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove a subject assignment' })
  @ApiResponse({ status: 200, description: 'Subject assignment removed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  removeAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.removeSubjectAssignment(id, req.user?.tenant_id ?? '');
  }

  @Get(':id/assignments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all subject assignments for a staff member' })
  @ApiResponse({ status: 200, description: 'List of subject assignments returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  getAssignments(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.staffService.getAssignments(id, req.user?.tenant_id ?? '', academicYearId);
  }
}
