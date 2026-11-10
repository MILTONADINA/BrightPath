import { Module } from '@nestjs/common';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { AcademicCohortVersionController } from './academic-cohort-version.controller';
import { AcademicCohortVersionService } from './academic-cohort-version.service';

/** Academic structure versions: calendar, cohort and staff assignment (feature 31). */
@Module({
  controllers: [
    AcademicCalendarVersionController,
    AcademicCohortVersionController,
  ],
  providers: [AcademicCalendarVersionService, AcademicCohortVersionService],
})
export class AcademicVersionsModule {}
