import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { AcademicYearsService } from './academic/academic-years.service';
import { TermsService } from './academic/terms.service';
import { GradeLevelsService } from './academic/grade-levels.service';
import { CoursesService } from './academic/courses.service';
import { ProgramsService } from './academic/programs.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
  CreateTermDto,
  UpdateTermDto,
  CreateGradeLevelDto,
  UpdateGradeLevelDto,
  CreateProgramDto,
  UpdateProgramDto,
  CreateCourseDto,
  UpdateCourseDto,
} from './academic/dto/academic.dto';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicController {
  constructor(
    private readonly yearsService: AcademicYearsService,
    private readonly termsService: TermsService,
    private readonly gradeLevelsService: GradeLevelsService,
    private readonly coursesService: CoursesService,
    private readonly programsService: ProgramsService,
  ) {}

  // Academic Years
  @ApiOperation({ summary: 'Create academic year' })
  @ApiResponse({ status: 201, description: 'Create academic year' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('years')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new academic year' })
  @ApiResponse({ status: 201, description: 'Academic year created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createYear(@Body() data: CreateAcademicYearDto) {
    return this.yearsService.create(data as unknown as Prisma.academic_yearsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('years')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all academic years for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of academic years' })
  findAllYears(@Request() req: Express.Request) {
    return this.yearsService.findAll(req.user!.sub);
  }

  @Get('years/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single academic year by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year details' })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  findOneYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.yearsService.findOne(id, req.user!.tenant_id || '');
  }

  @Patch('years/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an academic year' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year updated' })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  updateYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAcademicYearDto,
    @Request() req: Express.Request,
  ) {
    return this.yearsService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.academic_yearsUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('years/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an academic year' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year deleted' })
  removeYear(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.yearsService.remove(id, req.user!.tenant_id || '');
  }

  // Terms
  @Post('terms')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new term' })
  @ApiResponse({ status: 201, description: 'Term created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createTerm(@Body() data: CreateTermDto) {
    return this.termsService.create(data as unknown as Prisma.termsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('terms')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all terms, optionally filtered by academic year' })
  @ApiQuery({ name: 'academic_year_id', required: false, description: 'Filter by academic year ID' })
  @ApiResponse({ status: 200, description: 'List of terms' })
  findAllTerms(
    @Request() req: Express.Request,
    @Query('academic_year_id') academicYearId?: string,
  ) {
    return this.termsService.findAll(req.user!.sub, academicYearId);
  }

  @Get('terms/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single term by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term details' })
  @ApiResponse({ status: 404, description: 'Term not found' })
  findOneTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.termsService.findOne(id, req.user!.tenant_id || '');
  }

  @Patch('terms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a term' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term updated' })
  @ApiResponse({ status: 404, description: 'Term not found' })
  updateTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateTermDto,
    @Request() req: Express.Request,
  ) {
    return this.termsService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.termsUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('terms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a term' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term deleted' })
  removeTerm(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.termsService.remove(id, req.user!.tenant_id || '');
  }

  // Grade Levels
  @Post('grade-levels')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new grade level' })
  @ApiResponse({ status: 201, description: 'Grade level created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createGradeLevel(
    @Request() req: Express.Request,
    @Body() data: CreateGradeLevelDto,
  ) {
    return this.gradeLevelsService.create(req.user!.sub, data as unknown as Prisma.grade_levelsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('grade-levels')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all grade levels for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of grade levels' })
  findAllGradeLevels(@Request() req: Express.Request) {
    return this.gradeLevelsService.findAll(req.user!.sub);
  }

  @Get('grade-levels/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single grade level by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade level details' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  findOneGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.gradeLevelsService.findOne(id, req.user!.tenant_id || '');
  }

  @Patch('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a grade level' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade level updated' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  updateGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateGradeLevelDto,
    @Request() req: Express.Request,
  ) {
    return this.gradeLevelsService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.grade_levelsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a grade level' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade level deleted' })
  removeGradeLevel(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.gradeLevelsService.remove(id, req.user!.tenant_id || '');
  }

  // Programs
  @Post('programs')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new program' })
  @ApiResponse({ status: 201, description: 'Program created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createProgram(
    @Request() req: Express.Request,
    @Body() data: CreateProgramDto,
  ) {
    return this.programsService.create(req.user!.sub, data as unknown as Prisma.programsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('programs')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all programs for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of programs' })
  findAllPrograms(@Request() req: Express.Request) {
    return this.programsService.findAll(req.user!.sub);
  }

  @Get('programs/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single program by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Program details' })
  @ApiResponse({ status: 404, description: 'Program not found' })
  findOneProgram(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.programsService.findOne(id, req.user!.tenant_id || '');
  }

  @Patch('programs/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a program' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Program updated' })
  @ApiResponse({ status: 404, description: 'Program not found' })
  updateProgram(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateProgramDto,
    @Request() req: Express.Request,
  ) {
    return this.programsService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.programsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('programs/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a program' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Program deleted' })
  removeProgram(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.programsService.remove(id, req.user!.tenant_id || '');
  }

  // Courses
  @Post('courses')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new course' })
  @ApiResponse({ status: 201, description: 'Course created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createCourse(
    @Request() req: Express.Request,
    @Body() data: CreateCourseDto,
  ) {
    return this.coursesService.create(req.user!.sub, data as unknown as Prisma.coursesUncheckedCreateInput & { program_id?: string }); // DTO→Prisma type bridge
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
    return this.coursesService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.coursesUncheckedUpdateInput & { program_id?: string }); // DTO→Prisma type bridge
  }

  @Delete('courses/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a course' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course deleted' })
  removeCourse(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.coursesService.remove(id, req.user!.tenant_id || '');
  }
}
