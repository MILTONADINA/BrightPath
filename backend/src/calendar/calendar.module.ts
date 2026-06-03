import { Module } from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { CalendarEventsService } from './calendar-events.service';
import { CalendarAcademicService } from './calendar-academic.service';
import { CalendarController } from './calendar.controller';
import { CalendarToolsController } from './calendar-tools.controller';
import { CalendarEventsReadController } from './calendar-events-read.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [CalendarService, CalendarEventsService, CalendarAcademicService],
  controllers: [
    CalendarController,
    CalendarToolsController,
    CalendarEventsReadController,
  ],
  exports: [CalendarService],
})
export class CalendarModule {}
