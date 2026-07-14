import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFilesService } from './assignment-files.service';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { AssignmentSubmissionsReadController } from './assignment-submissions-read.controller';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';
import { AssignmentRemindersController } from './assignment-reminders.controller';
import { AssignmentRemindersService } from './assignment-reminders.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    AssignmentsController,
    AssignmentsAdminController,
    AssignmentFilesController,
    AssignmentSubmissionsController,
    AssignmentSubmissionsReadController,
    AssignmentRemindersController,
  ],
  providers: [
    AssignmentsService,
    AssignmentFilesService,
    AssignmentSubmissionsService,
    AssignmentSubmissionsReadService,
    AssignmentRemindersService,
  ],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
