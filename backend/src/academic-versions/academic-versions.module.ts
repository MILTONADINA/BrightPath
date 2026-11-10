import { Module } from '@nestjs/common';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { AcademicCohortVersionController } from './academic-cohort-version.controller';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import { AcademicAssignmentVersionController } from './academic-assignment-version.controller';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';

/** Academic structure versions: calendar, cohort and staff assignment (feature 31). */
@Module({
  controllers: [
    AcademicCalendarVersionController,
    AcademicCohortVersionController,
    AcademicAssignmentVersionController,
  ],
  providers: [
    AcademicCalendarVersionService,
    AcademicCohortVersionService,
    AcademicAssignmentVersionService,
  ],
})
export class AcademicVersionsModule {}
