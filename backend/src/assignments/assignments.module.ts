import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFilesService } from './assignment-files.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    AssignmentsController,
    AssignmentsAdminController,
    AssignmentFilesController,
  ],
  providers: [AssignmentsService, AssignmentFilesService],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
