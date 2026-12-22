import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
  RefusingReleaseEvidenceProducerAuthority,
} from './release-evidence-producer.port';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';
import { ReleaseEvidenceController } from './release-evidence.controller';

/**
 * Feature 80 FR-023: the release evidence producer. Import it in the app module
 * together with its release-catalogue entry. The authority binding below
 * refuses every caller until the owner of the producer identity replaces it.
 */
@Module({
  imports: [PrismaModule],
  controllers: [ReleaseEvidenceController],
  providers: [
    ReleaseEvidenceRecordService,
    {
      provide: RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
      useClass: RefusingReleaseEvidenceProducerAuthority,
    },
  ],
})
export class ReleaseEvidenceModule {}
