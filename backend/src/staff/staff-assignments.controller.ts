import {
  Controller,
  Post,
  Delete,
  Get,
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
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AssignSubjectDto } from './dto/assign-subject.dto';
import { StaffService } from './staff.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffAssignmentsController {
  constructor(private readonly staffService: StaffService) {}

  @Post('assignments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a subject to a staff member' })
  @ApiResponse({
    status: 201,
    description: 'Subject assigned to staff successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  assignSubject(
    @Body() data: AssignSubjectDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.assignSubject({
      ...data,
      tenantId: requireTenantId(req.user?.tenant_id),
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
    return this.staffService.removeSubjectAssignment(
      id,
      requireTenantId(req.user?.tenant_id),
    );
  }

  @Get(':id/assignments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all subject assignments for a staff member' })
  @ApiResponse({
    status: 200,
    description: 'List of subject assignments returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  getAssignments(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.staffService.getAssignments(
      id,
      requireTenantId(req.user?.tenant_id),
      academicYearId,
    );
  }
}
