import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { MessagePrefsController } from './message-prefs.controller';
import { AdminTablesController } from './admin-tables.controller';
import { AdminTablesService } from './admin-tables.service';
import { MessageOptInsService } from './message-opt-ins.service';

/**
 * ExamsMessagesModule — messaging preferences and the admin DB browser.
 *
 * F-017 dedup: the teacher exam-timetable GET (ExamSlotsController, @SkipRoles,
 * read-only over exam_timetable_entries) was removed because it SHADOWED the
 * role-gated ExamTimetableSlotsController (full CRUD over exam_timetable_slots,
 * the same table the portal writes to). The keeper now serves read + write from
 * one table, fixing the prior read/write table mismatch. University exam
 * period/timetable reads are served by UniversityExamsController.
 */
@Module({
  imports: [PrismaModule],
  controllers: [MessagePrefsController, AdminTablesController],
  providers: [AdminTablesService, MessageOptInsService],
})
export class ExamsMessagesModule {}
