import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { MaterialProgressController } from './material-progress.controller';
import { MaterialProgressService } from './material-progress.service';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    LmsController,
    LmsMaterialsController,
    MaterialProgressController,
  ],
  providers: [MaterialProgressService, LmsMaterialsQueryService],
  exports: [],
})
export class LmsModule {}
