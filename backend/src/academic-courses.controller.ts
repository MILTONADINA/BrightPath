import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { CoursesService } from './academic/courses.service';
import { ApiCoursesPageOk } from './academic/academic-terms-list-api.decorator';
import { requireActorId } from './common/require-actor-id';
import { requireTenantId } from './common/require-tenant-id';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  CreateCourseDto,
  CoursesListQueryDto,
  UpdateCourseDto,
} from './academic/dto/academic.dto';

/**
 * Academic Courses Controller (split from AcademicProgramsCoursesController)
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicCoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post('courses')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new course' })
  @ApiResponse({ status: 201, description: 'Course created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createCourse(@Request() req: Express.Request, @Body() data: CreateCourseDto) {
    return this.coursesService.create(
      requireActorId(req.user?.sub),
      data as unknown as Prisma.coursesUncheckedCreateInput & {
        program_id?: string;
      },
    );
  }

  @Get('courses')
  // EXAM_OFFICER is here because the exam timetable's Course picker reads this
  // route, and exam_officer is a role the timetable exists for: it can reach
  // /exam/timetable in the portal and SLOT_ROLES admits it on the write
  // endpoints. Without it the picker 403s and the officer sees an empty
  // dropdown on a screen they are authorized to use. Read-only, tenant-scoped,
  // and strictly narrower than the exam data they already manage.
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'List all courses for the current tenant' })
  @ApiCoursesPageOk()
  findAllCourses(
    @Request() req: Express.Request,
    @Query() query: CoursesListQueryDto,
  ) {
    return this.coursesService.findAll(requireActorId(req.user?.sub), {
      programId: query.program_id,
      search: query.search,
      page: query.page,
      limit: query.limit,
    });
  }

  @Get('courses/:id')
  // Same reasoning as the list route above: the timetable edit path resolves a
  // single course, so denying it here would break editing an existing slot.
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get a single course by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course details' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findOneCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.coursesService.findOne(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Patch('courses/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a course' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course updated' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  updateCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCourseDto,
    @Request() req: Express.Request,
  ) {
    return this.coursesService.update(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
      requireActorId(req.user?.sub),
    );
  }

  @Delete('courses/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a course' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course deleted' })
  removeCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.coursesService.remove(id, requireTenantId(req.user?.tenant_id));
  }
}
