import { Module } from '@nestjs/common';
import { ExamTimetableSlotsController } from './exam-timetable-slots.controller';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * ExamTimetableSlotsModule — term-scoped exam slots and practice-test result
 * submission. Separate from ExamsModule to keep the session-scoped K-12 exam
 * subsystem untouched and stay within file-size limits.
 */
@Module({
  imports: [PrismaModule],
  controllers: [ExamTimetableSlotsController],
  providers: [ExamTimetableSlotsService, PracticeTestResultsService],
})
export class ExamTimetableSlotsModule {}
