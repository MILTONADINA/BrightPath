import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { OperatorReleaseEvidenceProducerAuthority } from './operator-release-evidence-producer.authority';
import { ReleaseEvidenceDutyModule } from './release-evidence-duty.module';
import { ReleaseEvidenceListService } from './release-evidence-list.service';
import { RELEASE_EVIDENCE_PRODUCER_AUTHORITY } from './release-evidence-producer.port';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';
import { ReleaseEvidenceController } from './release-evidence.controller';

/**
 * Feature 80 FR-023: the release evidence producer and its lists. The authority
 * bound below admits only a platform operator holding the record duty.
 */
@Module({
  imports: [PrismaModule, ReleaseEvidenceDutyModule],
  controllers: [ReleaseEvidenceController],
  providers: [
    ReleaseEvidenceRecordService,
    ReleaseEvidenceListService,
    {
      provide: RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
      useClass: OperatorReleaseEvidenceProducerAuthority,
    },
  ],
})
export class ReleaseEvidenceModule {}
