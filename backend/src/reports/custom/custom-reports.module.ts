import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CustomReportReadController } from './read.controller';
import { CustomReportReadService } from './read.service';
import { CustomReportReaderGuard } from './reader.guard';
import { CustomReportWriteController } from './write.controller';
import { CustomReportWriteService } from './write.service';

/** Feature 52 FR-023: school custom reports over a closed catalogue. */
@Module({
  imports: [PrismaModule],
  controllers: [CustomReportReadController, CustomReportWriteController],
  providers: [
    CustomReportReadService,
    CustomReportWriteService,
    CustomReportReaderGuard,
  ],
})
export class CustomReportsModule {}
