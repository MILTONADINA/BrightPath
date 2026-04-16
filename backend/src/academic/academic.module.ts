import { Module } from '@nestjs/common';
import { AcademicYearsService } from './academic-years.service';
import { TermsService } from './terms.service';
import { GradeLevelsService } from './grade-levels.service';
import { CoursesService } from './courses.service';
import { ProgramsService } from './programs.service';
import { AcademicController } from '../academic.controller';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { AcademicProgramsCoursesController } from '../academic-programs-courses.controller';
import { SubjectsController } from './subjects.controller';

@Module({
  controllers: [AcademicController, AcademicGradeLevelsController, AcademicProgramsCoursesController, SubjectsController],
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
