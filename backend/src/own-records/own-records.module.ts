import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { OwnRecordGuard } from './own-record.guard';
import { OwnRecordsController } from './own-records.controller';
import { OwnRecordsService } from './own-records.service';

@Module({
  imports: [PrismaModule],
  controllers: [OwnRecordsController],
  providers: [OwnRecordsService, OwnRecordGuard],
})
export class OwnRecordsModule {}
