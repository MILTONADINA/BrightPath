import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AlumniOutcomesActivationGuard } from './alumni-outcomes-activation.guard';
import { AlumniMetricsController } from './alumni-metrics.controller';
import { AlumniMetricsService } from './alumni-metrics.service';
import { AlumniOutcomeReportsController } from './alumni-outcome-reports.controller';
import { AlumniEmploymentOutcomesService } from './alumni-employment-outcomes.service';
import { AlumniGeographyService } from './alumni-geography.service';
import { AlumniChaptersController } from './alumni-chapters.controller';
import { AlumniChaptersService } from './alumni-chapters.service';
import { AlumniRegulatorSubmissionsController } from './alumni-regulator-submissions.controller';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';
import { AlumniInternationalController } from './alumni-international.controller';
import { AlumniJourneysService } from './alumni-journeys.service';
import { AlumniWiresService } from './alumni-wires.service';
import { AlumniWirePrerequisitesController } from './alumni-wire-prerequisites.controller';
import { AlumniWirePrerequisitesService } from './alumni-wire-prerequisites.service';
import { AlumniMetricValuesEvidenceController } from './alumni-metric-values-evidence.controller';
import { AlumniGeographyEvidenceController } from './alumni-geography-evidence.controller';
import { AlumniJourneyEvidenceController } from './alumni-journey-evidence.controller';
import { AlumniEvidenceQueueController } from './alumni-evidence-queue.controller';
import { AlumniEvidenceQueueGuard } from './alumni-evidence-queue.guard';
import { AlumniEvidenceQueueService } from './alumni-evidence-queue.service';
import {
  ALUMNI_OUTCOME_GRANT_READER,
  NoAlumniOutcomeGrantsReader,
} from './alumni-outcome-grants.port';
import { PrismaService } from '../prisma/prisma.service';
import {
  EVIDENCE_RECEIPT_READER,
  EVIDENCE_RELEASE_ADMISSION,
  EvidenceReceiptReader,
  EvidenceReleaseAdmission,
  NAMED_EVIDENCE_APPROVER,
  NamedEvidenceApprover,
  NoEvidenceReleaseAdmission,
  UnavailableEvidenceReceipts,
} from './governed-evidence/evidence-contract';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { evidenceApprovers } from './governed-evidence/evidence-approver.binding';

/**
 * Feature 49 (BPB-ALUMNI-OUTCOMES-INTERNATIONAL). Non-activating: every route
 * is behind AlumniOutcomesActivationGuard, which refuses while the row's
 * register cells are PENDING (FR-016). Must be imported BEFORE AlumniModule
 * so `/alumni/journeys` and `/alumni/chapters` are not shadowed by
 * `/alumni/:id`.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    AlumniMetricsController,
    AlumniOutcomeReportsController,
    AlumniRegulatorSubmissionsController,
    AlumniChaptersController,
    AlumniInternationalController,
    AlumniWirePrerequisitesController,
    AlumniMetricValuesEvidenceController,
    AlumniGeographyEvidenceController,
    AlumniJourneyEvidenceController,
    AlumniEvidenceQueueController,
  ],
  providers: [
    AlumniOutcomesActivationGuard,
    AlumniEvidenceQueueGuard,
    {
      provide: AlumniEvidenceQueueService,
      inject: [
        PrismaService,
        EVIDENCE_RECEIPT_READER,
        EVIDENCE_RELEASE_ADMISSION,
      ],
      useFactory: (
        prisma: PrismaService,
        reader: EvidenceReceiptReader,
        admission: EvidenceReleaseAdmission,
      ) => new AlumniEvidenceQueueService(prisma, reader, admission),
    },
    AlumniMetricsService,
    AlumniEmploymentOutcomesService,
    AlumniGeographyService,
    AlumniChaptersService,
    AlumniRegulatorSubmissionsService,
    AlumniJourneysService,
    AlumniWiresService,
    {
      provide: ALUMNI_OUTCOME_GRANT_READER,
      useClass: NoAlumniOutcomeGrantsReader,
    },
    // Governed evidence: the receipt and release bindings refuse (FR-016); the
    // approver is the school-named grant (FR-018), request scoped.
    { provide: EVIDENCE_RECEIPT_READER, useClass: UnavailableEvidenceReceipts },
    {
      provide: NAMED_EVIDENCE_APPROVER,
      inject: [NamedApproverService, PrismaService],
      useFactory: evidenceApprovers,
    },
    {
      provide: EVIDENCE_RELEASE_ADMISSION,
      useClass: NoEvidenceReleaseAdmission,
    },
    {
      provide: GovernedAlumniEvidenceService,
      inject: [
        PrismaService,
        EVIDENCE_RECEIPT_READER,
        NAMED_EVIDENCE_APPROVER,
        EVIDENCE_RELEASE_ADMISSION,
      ],
      useFactory: (
        prisma: PrismaService,
        reader: EvidenceReceiptReader,
        approvers: NamedEvidenceApprover,
        admission: EvidenceReleaseAdmission,
      ) =>
        new GovernedAlumniEvidenceService(prisma, reader, approvers, admission),
    },
    // FR-018: the same approver and release bindings.
    {
      provide: AlumniWirePrerequisitesService,
      inject: [
        PrismaService,
        NAMED_EVIDENCE_APPROVER,
        EVIDENCE_RELEASE_ADMISSION,
      ],
      useFactory: (
        prisma: PrismaService,
        approvers: NamedEvidenceApprover,
        admission: EvidenceReleaseAdmission,
      ) => new AlumniWirePrerequisitesService(prisma, approvers, admission),
    },
  ],
})
export class AlumniOutcomesModule {}
