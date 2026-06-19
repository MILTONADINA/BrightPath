import { Module } from '@nestjs/common';
import { TimetableController } from './timetable.controller';
import { TimetableEntriesController } from './timetable-entries.controller';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableService } from './timetable.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStatsService } from './timetable-stats.service';
import { TimetableActivationService } from './timetable-activation.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  // Order matters: the entries controllers expose STATIC `timetables/entries`
  // routes that must be registered BEFORE TimetableController's catch-all
  // `@Get(':id')` — otherwise Express matches `/timetables/entries` against
  // `:id` and ParseUUIDPipe 400s ("uuid is expected").
  controllers: [
    TimetableEntriesCrudController,
    TimetableEntriesController,
    TimetableController,
  ],
  providers: [
    TimetableService,
    TimetableEntriesService,
    TimetableSchedulesService,
    TimetableStatsService,
    TimetableActivationService,
  ],
  exports: [TimetableService],
})
export class TimetableModule {}
