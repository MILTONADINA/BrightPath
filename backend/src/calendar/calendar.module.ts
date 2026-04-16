import { Module } from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { CalendarEventsService } from './calendar-events.service';
import { CalendarAcademicService } from './calendar-academic.service';
import { CalendarController } from './calendar.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [CalendarService, CalendarEventsService, CalendarAcademicService],
  controllers: [CalendarController],
  exports: [CalendarService],
})
export class CalendarModule {}
