import { Module } from '@nestjs/common';
import { TimetableController } from './timetable.controller';
import { TimetableEntriesController } from './timetable-entries.controller';
import { TimetableService } from './timetable.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TimetableController, TimetableEntriesController],
  providers: [
    TimetableService,
    TimetableEntriesService,
    TimetableSchedulesService,
  ],
  exports: [TimetableService],
})
export class TimetableModule {}
