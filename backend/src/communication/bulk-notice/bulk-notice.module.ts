import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { BulkNoticeController } from './bulk-notice.controller';
import { BulkNoticeService } from './bulk-notice.service';
import {
  BULK_NOTICE_TRANSPORT,
  TestBulkNoticeTransport,
} from './bulk-notice.transport';

/** features/feature-09 FR-029/FR-030. Only the test transport is bound. */
@Module({
  imports: [PrismaModule],
  controllers: [BulkNoticeController],
  providers: [
    BulkNoticeService,
    { provide: BULK_NOTICE_TRANSPORT, useClass: TestBulkNoticeTransport },
  ],
})
export class BulkNoticeModule {}
