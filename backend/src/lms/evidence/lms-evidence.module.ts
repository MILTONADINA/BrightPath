import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleEvidenceAuthority } from '../lms-lifecycle-approvers';
import { LmsEvidenceWriter } from './lms-evidence-write.helper';
import { LmsCompletionReadsController } from './lms-completion-reads.controller';
import { LmsDiscussionReadsController } from './lms-discussion-reads.controller';
import { LmsEvidenceActors } from './lms-evidence-actor.service';
import { LmsEvidenceReads } from './lms-evidence-reads.service';
import { LmsEvidenceController } from './lms-evidence.controller';
import { LmsMediaReadsController } from './lms-media-reads.controller';
import { LmsDiscussionPolicyLifecycleService } from './lms-discussion-policy-lifecycle.service';
import { LmsCompletionEvidenceLifecycleService } from './lms-completion-evidence-lifecycle.service';
import { LmsMeasurementEvidenceLifecycleService } from './lms-measurement-evidence-lifecycle.service';
import { LmsMediaRepresentationLifecycleService } from './lms-media-representation-lifecycle.service';

/** Shared by LMS and offline: one writer, real named approvers, no invented sources. */
@Module({
  imports: [PrismaModule, LmsApproverBindingsModule],
  controllers: [
    LmsEvidenceController,
    LmsDiscussionReadsController,
    LmsCompletionReadsController,
    LmsMediaReadsController,
  ],
  providers: [
    LmsEvidenceActors,
    LmsEvidenceReads,
    {
      provide: LmsEvidenceWriter,
      inject: [PrismaService, LmsLifecycleEvidenceAuthority],
      useFactory: (
        prisma: PrismaService,
        authority: LmsLifecycleEvidenceAuthority,
      ) => new LmsEvidenceWriter(prisma, authority),
    },
    ...[
      LmsDiscussionPolicyLifecycleService,
      LmsCompletionEvidenceLifecycleService,
      LmsMeasurementEvidenceLifecycleService,
      LmsMediaRepresentationLifecycleService,
    ].map((service) => ({
      provide: service,
      inject: [LmsEvidenceWriter],
      useFactory: (writer: LmsEvidenceWriter) => new service(writer),
    })),
  ],
  exports: [
    LmsEvidenceWriter,
    LmsDiscussionPolicyLifecycleService,
    LmsCompletionEvidenceLifecycleService,
    LmsMeasurementEvidenceLifecycleService,
    LmsMediaRepresentationLifecycleService,
  ],
})
export class LmsEvidenceModule {}
