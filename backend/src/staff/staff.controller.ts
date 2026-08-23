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
import { Request } from 'express';
import { StaffService } from './staff.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffQueryDto, StaffStatsQueryDto } from './dto/staff-query.dto';

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new staff member' })
  @ApiResponse({
    status: 201,
    description: 'Staff member created successfully',
  })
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get staff statistics' })
  @ApiResponse({ status: 200, description: 'Staff statistics returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  async getStats(
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
    @Query() query: StaffStatsQueryDto = {},
  ) {
    return query.organizationId
      ? this.staffService.getStats(
          req.user?.tenant_id ?? '',
          query.organizationId,
          req.user?.sub ?? '',
        )
      : this.staffService.getStats(req.user?.tenant_id ?? '');
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List all staff members with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated list of staff members' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  findAll(
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
    @Query() query: StaffQueryDto,
  ) {
    return this.staffService.findAll({
      search: query.search,
      tenantId: req.user?.tenant_id ?? '',
      page: query.page ?? 1,
      limit: query.limit ?? 25,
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
  @ApiResponse({
    status: 200,
    description: 'Staff member updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStaffDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.update(id, req.user?.tenant_id ?? '', data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a staff member' })
  @ApiResponse({
    status: 200,
    description: 'Staff member deleted successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.remove(
      id,
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
    );
  }
}
