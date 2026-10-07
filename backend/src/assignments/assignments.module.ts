import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFilesService } from './assignment-files.service';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { AssignmentSubmissionsReadController } from './assignment-submissions-read.controller';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';
import { AssignmentRemindersController } from './assignment-reminders.controller';
import { AssignmentRemindersService } from './assignment-reminders.service';
import { PrismaModule } from '../prisma/prisma.module';
import { FilesModule } from '../files/files.module';

@Module({
  // FilesModule: INV-STORAGE-006 attach (FilesScanService) and the guarded
  // read capability (FilesStorageService) for assignment evidence.
  imports: [PrismaModule, FilesModule],
  controllers: [
    AssignmentsController,
    AssignmentsAdminController,
    AssignmentFilesController,
    AssignmentFileUploadsController,
    AssignmentSubmissionsController,
    AssignmentSubmissionsReadController,
    AssignmentRemindersController,
  ],
  providers: [
    AssignmentsService,
    AssignmentFilesService,
    AssignmentFileUploadsService,
    AssignmentSubmissionsService,
    AssignmentSubmissionsReadService,
    AssignmentRemindersService,
  ],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
