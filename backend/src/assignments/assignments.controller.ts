import {
  Controller,
  Get,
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
} from '@nestjs/swagger';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';

@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'List all assignments with optional filters' })
  @ApiResponse({
    status: 200,
    description: 'Assignments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    @Query('courseId') courseId: string,
    @Query('classId') classId: string,
    @Query('termId') termId: string,
    @Query('status') status: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // Forward roles so the service hides draft (unpublished) assignments from
    // non-staff callers (students/parents).
    return this.assignmentsService.findAll(
      tenantId,
      courseId,
      classId,
      termId,
      status,
      req.userRoles ?? [],
    );
  }

  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'Get a single assignment by ID' })
  @ApiResponse({ status: 200, description: 'Assignment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    // Forward caller identity so the service scopes submissions: a STUDENT sees
    // only their own; privileged graders see all (object-level auth).
    return this.assignmentsService.findOne(
      id,
      tenantId,
      req.user?.sub,
      req.userRoles ?? [],
    );
  }
}
