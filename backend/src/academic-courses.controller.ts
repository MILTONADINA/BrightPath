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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { CoursesService } from './academic/courses.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import { CreateCourseDto, UpdateCourseDto } from './academic/dto/academic.dto';

/**
 * Academic Courses Controller (split from AcademicProgramsCoursesController)
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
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
      req.user!.sub,
      data as unknown as Prisma.coursesUncheckedCreateInput & {
        program_id?: string;
      },
    );
  }

  @Get('courses')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all courses for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of courses' })
  findAllCourses(@Request() req: Express.Request) {
    return this.coursesService.findAll(req.user!.sub);
  }

  @Get('courses/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single course by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course details' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findOneCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.coursesService.findOne(id, req.user!.tenant_id || '');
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
      req.user!.tenant_id || '',
      data as unknown as Prisma.coursesUncheckedUpdateInput & {
        program_id?: string;
      },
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
    return this.coursesService.remove(id, req.user!.tenant_id || '');
  }
}
