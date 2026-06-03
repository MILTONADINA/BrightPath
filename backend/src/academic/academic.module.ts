import { Module } from '@nestjs/common';
import { AcademicYearsService } from './academic-years.service';
import { TermsService } from './terms.service';
import { GradeLevelsService } from './grade-levels.service';
import { CoursesService } from './courses.service';
import { ProgramsService } from './programs.service';
import { AcademicController } from '../academic.controller';
import { AcademicTermsController } from '../academic-terms.controller';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { AcademicProgramsCoursesController } from '../academic-programs-courses.controller';
import { AcademicCoursesController } from '../academic-courses.controller';
import { SubjectsController } from './subjects.controller';
import { SubjectsAdminController } from './subjects-admin.controller';
import { SubjectsEnrollmentsController } from './subjects-enrollments.controller';

@Module({
  controllers: [
    AcademicController,
    AcademicTermsController,
    AcademicGradeLevelsController,
    AcademicProgramsCoursesController,
    AcademicCoursesController,
    SubjectsController,
    SubjectsAdminController,
    SubjectsEnrollmentsController,
  ],
  providers: [
    AcademicYearsService,
    TermsService,
    GradeLevelsService,
    CoursesService,
    ProgramsService,
  ],
  exports: [
    AcademicYearsService,
    TermsService,
    GradeLevelsService,
    CoursesService,
    ProgramsService,
  ],
})
export class AcademicModule {}
