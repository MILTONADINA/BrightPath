import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { UniversityRecordChoicesService } from './records.choices.service';
import { UniversityRecordsController } from './records.controller';
import { UniversityRecordDraftsController } from './records.drafts.controller';
import { UniversityRecordDraftsService } from './records.drafts.service';
import { UniversityRecordsGuard } from './records.guard';
import { UniversityRecordsPublishedService } from './records.published.service';

@Module({
  imports: [PrismaModule],
  controllers: [UniversityRecordDraftsController, UniversityRecordsController],
  providers: [
    UniversityRecordsGuard,
    UniversityRecordDraftsService,
    UniversityRecordsPublishedService,
    UniversityRecordChoicesService,
  ],
})
export class UniversityRecordsModule {}
