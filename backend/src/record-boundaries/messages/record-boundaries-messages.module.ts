import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RecordBoundariesMessageClassService } from './record-boundaries-message-class.service';
import { RecordBoundariesMessageDirectService } from './record-boundaries-message-direct.service';
import { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';
import { RecordBoundariesMessageGroupService } from './record-boundaries-message-group.service';
import { RecordBoundariesMessageReadService } from './record-boundaries-message-read.service';
import { RecordBoundariesMessagesReadController } from './record-boundaries-messages-read.controller';
import { RecordBoundariesMessagesSendController } from './record-boundaries-messages-send.controller';

/**
 * Feature 31 message audience boundary (features/feature-31-record-boundaries.md
 * FR-025..FR-029, US-31.6). Lives beside RealTimeMessagesModule and shares none
 * of its write paths; it reuses only the relationship directory helper.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    RecordBoundariesMessagesSendController,
    RecordBoundariesMessagesReadController,
  ],
  providers: [
    RecordBoundariesMessageClassService,
    RecordBoundariesMessageDirectService,
    RecordBoundariesMessageGroupService,
    RecordBoundariesMessageDispatchService,
    RecordBoundariesMessageReadService,
  ],
  exports: [RecordBoundariesMessageDispatchService],
})
export class RecordBoundariesMessagesModule {}
