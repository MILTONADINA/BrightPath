import { Module } from '@nestjs/common';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import { RecordBoundariesAttendanceProjectionsController } from './attendance-projections.controller';
import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';

/**
 * Feature 31 course attendance projections (FR-015). Reads the record-boundary
 * attendance tables (sessions, session marks, commits, commit marks,
 * corrections). PrismaService is global.
 */
@Module({
  controllers: [RecordBoundariesAttendanceProjectionsController],
  providers: [RecordBoundariesAttendanceProjectionsService, ParentChildGuard],
})
export class RecordBoundariesAttendanceProjectionsModule {}
