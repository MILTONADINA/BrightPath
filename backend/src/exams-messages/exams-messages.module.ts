import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TertiaryExamsController } from './tertiary-exams.controller';
import { ExamSlotsController } from './exam-slots.controller';
import { MessagePrefsController } from './message-prefs.controller';
import { AdminTablesController } from './admin-tables.controller';
import { ExamSlotsService } from './exam-slots.service';
import { AdminTablesService } from './admin-tables.service';
import { MessageOptInsService } from './message-opt-ins.service';

/**
 * ExamsMessagesModule — fills the portal-crawl 404 gaps for university exam
 * reads, the teacher exam-timetable slots, messaging preferences, and the
 * admin DB browser. Routes that have no backing table return well-formed
 * empty results; the rest project real tenant-scoped data.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    TertiaryExamsController,
    ExamSlotsController,
    MessagePrefsController,
    AdminTablesController,
  ],
  providers: [ExamSlotsService, AdminTablesService, MessageOptInsService],
})
export class ExamsMessagesModule {}
