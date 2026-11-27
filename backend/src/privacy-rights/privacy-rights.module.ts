import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RightsCasesController } from './rights-cases.controller';
import { RightsCaseFulfilmentController } from './rights-case-fulfilment.controller';
import { RightsCaseExportController } from './rights-case-export.controller';
import { ProcessingRestrictionsController } from './processing-restrictions.controller';
import { TelemetrySignalHealthController } from './telemetry-signal-health.controller';
import { TelemetrySignalHealthService } from './telemetry-signal-health.service';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { RightsCaseExportService } from './rights-case-export.service';
import { RightsCaseExportDeliveryService } from './rights-case-export-delivery.service';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { ProcessingRestrictionBoundaryService } from './processing-restriction-boundary.service';
import {
  DisabledRightsExportArtifactStore,
  DisabledRightsSourceInventory,
  RIGHTS_EXPORT_ARTIFACT_STORE,
  RIGHTS_EXPORT_CAPABILITY_POLICY,
  RIGHTS_SOURCE_INVENTORY,
  UndecidedRightsExportCapabilityPolicy,
} from './rights-case-export-ports';

/**
 * Feature 83: privacy rights cases, access/portability export, corrections
 * and processing restrictions. The export seams are bound to their DISABLED
 * defaults (no source inventory, no byte store, no capability lifetime) until
 * a release profile approves real adapters.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    RightsCasesController,
    RightsCaseFulfilmentController,
    RightsCaseExportController,
    ProcessingRestrictionsController,
    TelemetrySignalHealthController,
  ],
  providers: [
    RightsCaseIntakeService,
    RightsCaseDecisionService,
    RightsCaseFulfilmentService,
    RightsCaseExportService,
    RightsCaseExportDeliveryService,
    ProcessingRestrictionService,
    ProcessingRestrictionBoundaryService,
    TelemetrySignalHealthService,
    {
      provide: RIGHTS_SOURCE_INVENTORY,
      useClass: DisabledRightsSourceInventory,
    },
    {
      provide: RIGHTS_EXPORT_ARTIFACT_STORE,
      useClass: DisabledRightsExportArtifactStore,
    },
    {
      provide: RIGHTS_EXPORT_CAPABILITY_POLICY,
      useClass: UndecidedRightsExportCapabilityPolicy,
    },
  ],
  exports: [ProcessingRestrictionBoundaryService],
})
export class PrivacyRightsModule {}
