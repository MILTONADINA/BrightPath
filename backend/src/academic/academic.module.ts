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
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { SubjectsAdminController } from './subjects-admin.controller';
import { SubjectsEnrollmentsController } from './subjects-enrollments.controller';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import { SubjectsWithdrawController } from './subjects-withdraw.controller';
import { ResearchProjectsController } from './research-projects.controller';
import { ResearchProjectsService } from './research-projects.service';
import { ProgramEnrollmentsController } from './program-enrollments.controller';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { CourseMaterialsController } from './course-materials.controller';
import { CourseMaterialsWriteController } from './course-materials-write.controller';
import { CourseMaterialsService } from './course-materials.service';
import { LmsMaterialsQueryService } from '../lms/lms-materials-query.service';
import { AcademicYearsCompatController } from './academic-years-compat.controller';
import { AcademicTimetableInitController } from './academic-timetable-init.controller';
import { AcademicTimetableInitService } from './academic-timetable-init.service';
import { AcademicEnrollmentCreateController } from './academic-enrollment-create.controller';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { ProgramPagesController } from './program-pages.controller';
import { ProgramPagesService } from './program-pages.service';
import { FilesModule } from '../files/files.module';

@Module({
  // FilesModule: INV-STORAGE-006 course-material attach (FilesScanService).
  imports: [FilesModule],
  controllers: [
    AcademicController,
    AcademicTermsController,
    AcademicGradeLevelsController,
    AcademicProgramsCoursesController,
    AcademicCoursesController,
    SubjectsController,
    SubjectsAdminController,
    SubjectsEnrollmentsController,
    SubjectsWithdrawController,
    ResearchProjectsController,
    ProgramEnrollmentsController,
    CourseMaterialsController,
    CourseMaterialsWriteController,
    AcademicYearsCompatController,
    AcademicTimetableInitController,
    AcademicEnrollmentCreateController,
    ProgramPagesController,
  ],
  providers: [
    AcademicTimetableInitService,
    AcademicEnrollmentCreateService,
    AcademicYearsService,
    TermsService,
    GradeLevelsService,
    CoursesService,
    ProgramsService,
    ProgramPagesService,
    ResearchProjectsService,
    ProgramEnrollmentsService,
    CourseMaterialsService,
    LmsMaterialsQueryService,
    SubjectsEnrollmentsService,
    SubjectOptionGroupsService,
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
