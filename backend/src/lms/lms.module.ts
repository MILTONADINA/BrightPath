import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { MaterialProgressController } from './material-progress.controller';
import { MaterialProgressService } from './material-progress.service';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { PrismaModule } from '../prisma/prisma.module';
import { FilesStorageService } from '../files/files-storage.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    LmsController,
    LmsMaterialsController,
    LmsMaterialsWriteController,
    MaterialProgressController,
  ],
  providers: [
    MaterialProgressService,
    LmsMaterialsQueryService,
    FilesStorageService,
  ],
  exports: [],
})
export class LmsModule {}
