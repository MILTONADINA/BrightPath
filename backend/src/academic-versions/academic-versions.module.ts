import { Module } from '@nestjs/common';
import { AcademicModule } from '../academic/academic.module';
import { AcademicYearCreateController } from './academic-year-create.controller';
import { AcademicCalendarYearChoicesController } from './academic-calendar-year-choices.controller';
import { AcademicStaffChoicesController } from './academic-staff-choices.controller';
import { AcademicChoicesService } from './academic-choices.service';
import { AcademicSetupReadsService } from './academic-setup-reads.service';
import { AcademicSetupStaffChoicesController } from './academic-setup-staff-choices.controller';
import { ClassTeacherController } from './class-teacher.controller';
import { ClassTeacherService } from './class-teacher.service';
import { AcademicAssignmentVersionController } from './academic-assignment-version.controller';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { AcademicCohortVersionController } from './academic-cohort-version.controller';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import { AcademicResourceVersionController } from './academic-resource-version.controller';
import { AcademicResourceVersionService } from './academic-resource-version.service';

/**
 * Academic structure versions of features/feature-31-record-boundaries.md
 * (US-31.1): calendars, cohorts, staff assignments and room/resource definitions as exact, appended versions.
 */
@Module({
  imports: [AcademicModule],
  controllers: [
    AcademicYearCreateController,
    AcademicCalendarVersionController,
    AcademicCohortVersionController,
    AcademicAssignmentVersionController,
    AcademicResourceVersionController,
    AcademicCalendarYearChoicesController,
    AcademicStaffChoicesController,
    AcademicSetupStaffChoicesController,
    ClassTeacherController,
  ],
  providers: [
    AcademicCalendarVersionService,
    AcademicCohortVersionService,
    AcademicAssignmentVersionService,
    AcademicResourceVersionService,
    AcademicChoicesService,
    AcademicSetupReadsService,
    ClassTeacherService,
  ],
})
export class AcademicVersionsModule {}
