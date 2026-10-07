import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { MaterialProgressController } from './material-progress.controller';
import { MaterialProgressService } from './material-progress.service';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { LmsAssignmentsController } from './lms-assignments.controller';
import { LmsAssignmentsService } from './lms-assignments.service';
import { LmsReadsController } from './lms-reads.controller';
import { LmsReadsService } from './lms-reads.service';
import { LmsMaterialsCreateController } from './lms-materials-create.controller';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { LmsSubmissionsController } from './lms-submissions.controller';
import { LmsSubmissionsService } from './lms-submissions.service';
import { LmsForumsController } from './lms-forums.controller';
import { LmsForumsService } from './lms-forums.service';
import { PrismaModule } from '../prisma/prisma.module';
import { FilesModule } from '../files/files.module';

@Module({
  // FilesModule: INV-STORAGE-006 material attach (FilesScanService) and the
  // guarded download capability (FilesStorageService).
  imports: [PrismaModule, FilesModule],
  controllers: [
    LmsController,
    LmsMaterialsController,
    LmsMaterialsWriteController,
    MaterialProgressController,
    LmsAssignmentsController,
    LmsReadsController,
    LmsMaterialsCreateController,
    LmsSubmissionsController,
    LmsForumsController,
  ],
  providers: [
    MaterialProgressService,
    LmsMaterialsQueryService,
    LmsAssignmentsService,
    LmsReadsService,
    LmsMaterialsCreateService,
    LmsSubmissionsService,
    LmsForumsService,
  ],
  exports: [],
})
export class LmsModule {}
