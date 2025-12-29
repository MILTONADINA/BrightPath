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
} from '@nestjs/common';
import { AcademicYearsService } from './academic/academic-years.service';
import { TermsService } from './academic/terms.service';
import { GradeLevelsService } from './academic/grade-levels.service';
import { CoursesService } from './academic/courses.service';
import { ProgramsService } from './academic/programs.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';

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
  @Post('years')
  @Roles(UserRole.ADMIN)
  createYear(@Body() data: Prisma.academic_yearsCreateInput) {
    return this.yearsService.create(data);
  }

  @Get('years')
  findAllYears() {
    return this.yearsService.findAll();
  }

  @Get('years/:id')
  findOneYear(@Param('id') id: string) {
    return this.yearsService.findOne(id);
  }

  @Patch('years/:id')
  @Roles(UserRole.ADMIN)
  updateYear(
    @Param('id') id: string,
    @Body() data: Prisma.academic_yearsUpdateInput,
  ) {
    return this.yearsService.update(id, data);
  }

  @Delete('years/:id')
  @Roles(UserRole.ADMIN)
  removeYear(@Param('id') id: string) {
    return this.yearsService.remove(id);
  }

  // Terms
  @Post('terms')
  @Roles(UserRole.ADMIN)
  createTerm(@Body() data: Prisma.termsCreateInput) {
    return this.termsService.create(data);
  }

  @Get('terms')
  findAllTerms(@Query('academic_year_id') academicYearId?: string) {
    return this.termsService.findAll(academicYearId);
  }

  @Get('terms/:id')
  findOneTerm(@Param('id') id: string) {
    return this.termsService.findOne(id);
  }

  @Patch('terms/:id')
  @Roles(UserRole.ADMIN)
  updateTerm(@Param('id') id: string, @Body() data: Prisma.termsUpdateInput) {
    return this.termsService.update(id, data);
  }

  @Delete('terms/:id')
  @Roles(UserRole.ADMIN)
  removeTerm(@Param('id') id: string) {
    return this.termsService.remove(id);
  }

  // Grade Levels
  @Post('grade-levels')
  @Roles(UserRole.ADMIN)
  createGradeLevel(
    @Request() req: Express.Request,
    @Body() data: Prisma.grade_levelsUncheckedCreateInput,
  ) {
    return this.gradeLevelsService.create(req.user!.sub, data);
  }

  @Get('grade-levels')
  findAllGradeLevels(@Request() req: Express.Request) {
    return this.gradeLevelsService.findAll(req.user!.sub);
  }

  @Get('grade-levels/:id')
  findOneGradeLevel(@Param('id') id: string) {
    return this.gradeLevelsService.findOne(id);
  }

  @Patch('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  updateGradeLevel(
    @Param('id') id: string,
    @Body() data: Prisma.grade_levelsUncheckedUpdateInput,
  ) {
    return this.gradeLevelsService.update(id, data);
  }

  @Delete('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  removeGradeLevel(@Param('id') id: string) {
    return this.gradeLevelsService.remove(id);
  }

  // Programs
  @Post('programs')
  @Roles(UserRole.ADMIN)
  createProgram(
    @Request() req: Express.Request,
    @Body() data: Prisma.programsUncheckedCreateInput,
  ) {
    return this.programsService.create(req.user!.sub, data);
  }

  @Get('programs')
  findAllPrograms(@Request() req: Express.Request) {
    return this.programsService.findAll(req.user!.sub);
  }

  @Get('programs/:id')
  findOneProgram(@Param('id') id: string) {
    return this.programsService.findOne(id);
  }

  @Patch('programs/:id')
  @Roles(UserRole.ADMIN)
  updateProgram(
    @Param('id') id: string,
    @Body() data: Prisma.programsUncheckedUpdateInput,
  ) {
    return this.programsService.update(id, data);
  }

  @Delete('programs/:id')
  @Roles(UserRole.ADMIN)
  removeProgram(@Param('id') id: string) {
    return this.programsService.remove(id);
  }

  // Courses
  @Post('courses')
  @Roles(UserRole.ADMIN)
  createCourse(
    @Request() req: Express.Request,
    @Body() data: Prisma.coursesUncheckedCreateInput,
  ) {
    return this.coursesService.create(req.user!.sub, data);
  }

  @Get('courses')
  findAllCourses(@Request() req: Express.Request) {
    return this.coursesService.findAll(req.user!.sub);
  }

  @Get('courses/:id')
  findOneCourse(@Param('id') id: string) {
    return this.coursesService.findOne(id);
  }

  @Patch('courses/:id')
  @Roles(UserRole.ADMIN)
  updateCourse(
    @Param('id') id: string,
    @Body() data: Prisma.coursesUncheckedUpdateInput,
  ) {
    return this.coursesService.update(id, data);
  }

  @Delete('courses/:id')
  @Roles(UserRole.ADMIN)
  removeCourse(@Param('id') id: string) {
    return this.coursesService.remove(id);
  }
}
