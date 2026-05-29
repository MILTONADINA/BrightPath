import { Module } from '@nestjs/common';
import { TimetableController } from './timetable.controller';
import { TimetableEntriesController } from './timetable-entries.controller';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableService } from './timetable.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStatsService } from './timetable-stats.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    TimetableController,
    TimetableEntriesController,
    TimetableEntriesCrudController,
  ],
  providers: [
    TimetableService,
    TimetableEntriesService,
    TimetableSchedulesService,
    TimetableStatsService,
  ],
  exports: [TimetableService],
})
export class TimetableModule {}
