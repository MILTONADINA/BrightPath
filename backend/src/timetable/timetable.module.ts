import { Module } from '@nestjs/common';
import { TimetableController } from './timetable.controller';
import { TimetableEntriesController } from './timetable-entries.controller';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableStudentController } from './timetable-student.controller';
import { TimetableService } from './timetable.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStudentService } from './timetable-student.service';
import { TimetableStatsService } from './timetable-stats.service';
import { TimetableActivationService } from './timetable-activation.service';
import { PrismaModule } from '../prisma/prisma.module';
import { TimetableOptionsController } from './timetable-options.controller';
import { TimetableOptionsService } from './timetable-options.service';
import { TimetableLifecycleController } from './timetable-lifecycle.controller';
import { TimetableEntryDeletionController } from './timetable-entry-deletion.controller';

@Module({
  imports: [PrismaModule],
  // Order matters: the entries controllers expose STATIC `timetables/entries`
  // routes that must be registered BEFORE TimetableController's catch-all
  // `@Get(':id')` — otherwise Express matches `/timetables/entries` against
  // `:id` and ParseUUIDPipe 400s ("uuid is expected").
  controllers: [
    TimetableOptionsController,
    TimetableEntryDeletionController,
    TimetableEntriesCrudController,
    TimetableEntriesController,
    TimetableStudentController,
    TimetableLifecycleController,
    TimetableController,
  ],
  providers: [
    TimetableService,
    TimetableEntriesService,
    TimetableSchedulesService,
    TimetableStudentService,
    TimetableStatsService,
    TimetableActivationService,
    TimetableOptionsService,
  ],
  exports: [TimetableService],
})
export class TimetableModule {}
