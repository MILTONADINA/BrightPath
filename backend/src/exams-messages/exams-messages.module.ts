import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ExamSlotsController } from './exam-slots.controller';
import { MessagePrefsController } from './message-prefs.controller';
import { AdminTablesController } from './admin-tables.controller';
import { ExamSlotsService } from './exam-slots.service';
import { AdminTablesService } from './admin-tables.service';
import { MessageOptInsService } from './message-opt-ins.service';

/**
 * ExamsMessagesModule — teacher exam-timetable slots, messaging preferences,
 * and the admin DB browser. University exam period/timetable reads are now
 * served by UniversityExamsController (real tenant-scoped queries) so the
 * former TertiaryExamsController empty stubs were removed.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ExamSlotsController,
    MessagePrefsController,
    AdminTablesController,
  ],
  providers: [ExamSlotsService, AdminTablesService, MessageOptInsService],
})
export class ExamsMessagesModule {}
