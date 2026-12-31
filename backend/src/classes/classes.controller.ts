// prettier-ignore
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
// prettier-ignore
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags,
  ApiUnauthorizedResponse, ApiForbiddenResponse } from '@nestjs/swagger';
import { Request } from 'express';
import { ClassesService } from './classes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AdmitsBySchoolGrant } from '../auth/role-grants/school-grant-route';
// prettier-ignore
import { classFields, CreateClassRequestDto } from './dto/create-class-request.dto';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { UpdateClassDto } from './dto/update-class.dto';
import { ListClassesQueryDto } from './dto/list-classes-query.dto';
// prettier-ignore
import { CLASSES_READ_ROLES, CLASSES_WRITE_ROLES } from './classes-policy.roles';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  AdmitsCohortHolder,
  heldSchools,
} from '../common/school-holder-list-door';

const tenantOf = (req: RoleScopedRequest) =>
  requireTenantId(req.user?.tenant_id);
const requestScope = (req: RoleScopedRequest) =>
  req.organizationScope ?? { tenantWide: false, organizationIds: [] };
@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}
  @Post()
  @DurableMutation('classes.class.create')
  @Roles(...CLASSES_WRITE_ROLES)
  @AdmitsBySchoolGrant('BP-ACADEMIC-COHORT-001')
  @ApiOperation({ summary: 'Create a new class' })
  @ApiResponse({ status: 201, description: 'Class created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  create(@Req() req: RoleScopedRequest, @Body() data: CreateClassRequestDto) {
    return this.classesService.create(
      { ...classFields(data), tenant_id: tenantOf(req) },
      requestScope(req),
    );
  }

  @Get()
  @Roles(...CLASSES_READ_ROLES)
  @ApiOperation({ summary: 'List all classes with optional filters' })
  @ApiResponse({ status: 200, description: 'Classes returned successfully' })
  async findAll(@Req() req: Request, @Query() query: ListClassesQueryDto) {
    const result = await this.classesService.findAll(
      requireActorId(req.user?.sub),
      {
        academicYearId: query.academic_year_id,
        teacherId: query.class_teacher_id,
        page: query.page ?? 1,
        limit: query.limit ?? 25,
      },
    );
    // F-043: hoist to a single envelope (data = bare array, meta at envelope
    // level) so the global ResponseInterceptor's `success` pass-through avoids
    // {data:{data,meta}} double-nesting — the native Flutter attendance &
    // grade-entry class pickers use a single-level unwrap and else get [].
    return { success: true, data: result.data, meta: result.meta };
  }
  @Get(':id')
  @Roles(...CLASSES_READ_ROLES)
  @AdmitsCohortHolder()
  @ApiOperation({ summary: 'Get a single class by ID' })
  @ApiResponse({ status: 200, description: 'Class returned successfully' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const held = heldSchools(req);
    if (held) return this.classesService.findHeld(id, tenantOf(req), held);
    return this.classesService.findOne(id, tenantOf(req), requestScope(req));
  }

  @Patch(':id')
  @Roles(...CLASSES_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a class' })
  @ApiResponse({ status: 200, description: 'Class updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateClassDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.classesService.update(
      id,
      tenantOf(req),
      data,
      requestScope(req),
    ); // DTO→Prisma type bridge
  }

  @Get(':id/student-count')
  @Roles(...CLASSES_READ_ROLES)
  @ApiOperation({ summary: 'Get student count for a class' })
  @ApiResponse({
    status: 200,
    description: 'Student count returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  getStudentCount(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.classesService.getStudentCount(
      id,
      tenantOf(req),
      requestScope(req),
    );
  }

  @Get(':id/timetable')
  @Roles(...CLASSES_READ_ROLES, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get timetable for a class' })
  @ApiResponse({ status: 200, description: 'Timetable returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  getTimetable(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.classesService.getTimetable(
      id,
      tenantOf(req),
      requestScope(req),
    );
  }

  @Delete(':id')
  @Roles(...CLASSES_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a class' })
  @ApiResponse({ status: 200, description: 'Class deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.classesService.remove(id, tenantOf(req), requestScope(req));
  }
}
