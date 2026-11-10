import { Module } from '@nestjs/common';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';

/** Academic structure versions: calendar, cohort and staff assignment (feature 31). */
@Module({
  controllers: [AcademicCalendarVersionController],
  providers: [AcademicCalendarVersionService],
})
export class AcademicVersionsModule {}
