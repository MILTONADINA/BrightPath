import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFilesService } from './assignment-files.service';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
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
    AssignmentRemindersController,
  ],
  providers: [
    AssignmentsService,
    AssignmentFilesService,
    AssignmentSubmissionsService,
    AssignmentRemindersService,
  ],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
