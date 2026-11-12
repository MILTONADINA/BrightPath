import { Module } from '@nestjs/common';
import { AssetsController } from './assets.controller';
import { AssetsAssignmentsController } from './assets-assignments.controller';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetInventoryController } from './asset-inventory.controller';
import { AssetsStoresController } from './assets-stores.controller';
import { AssetsService } from './assets.service';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { AssetInventoryService } from './asset-inventory.service';
import { AssetsStoresService } from './assets-stores.service';
import { AssetJourneyAcquisitionController } from './journeys/asj-acquisition.controller';
import { AssetJourneyCustodyController } from './journeys/asj-custody.controller';
import { AssetJourneyMaintenanceController } from './journeys/asj-maintenance.controller';
import { AssetJourneyDisposalController } from './journeys/asj-disposal.controller';
import { AssetJourneyReportsController } from './journeys/asj-reports.controller';
import { AssetJourneyAdmissionGuard } from './journeys/asj-admission.guard';
import { AssetJourneyAcquisitionService } from './journeys/asj-acquisition.service';
import { AssetJourneyAdvisoriesService } from './journeys/asj-advisories.service';
import {
  AssetJourneyAdvisoriesCronController,
  AssetJourneyAdvisoriesJob,
} from './journeys/asj-advisories.job';
import { AssetLegacyPatchGuard } from './journeys/asj-legacy-patch.guard';
import { AssetJourneyClassActivationService } from './journeys/asj-class-activation.service';
import { AssetJourneyHandoverService } from './journeys/asj-handover.service';
import { AssetJourneyTransitionsService } from './journeys/asj-transitions.service';
import { AssetJourneyMaintenanceService } from './journeys/asj-maintenance.service';
import { AssetJourneyDisposalService } from './journeys/asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './journeys/asj-disposal-corrections.service';
import { AssetJourneyReportsService } from './journeys/asj-reports.service';
import { AssetJourneyCustodyReportService } from './journeys/asj-reports-custody.service';
import { AssetJourneyScanIntentsService } from './journeys/asj-scan-intents.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Feature 58 journey controllers carry literal routes (assets/receipts,
    // assets/handovers, assets/disposals, assets/reports/*, assets/stores/
    // advisories); register them before the dynamic /assets/:id handlers.
    AssetJourneyAcquisitionController,
    AssetJourneyCustodyController,
    AssetJourneyMaintenanceController,
    AssetJourneyDisposalController,
    AssetJourneyReportsController,
    // AssetCategoriesController and AssetInventoryController must be registered
    // before AssetsController so that GET /assets/categories and
    // GET/POST /assets/inventory match their handlers instead of being shadowed
    // by AssetsController's GET /assets/:id (ParseUUIDPipe → 400).
    AssetCategoriesController,
    AssetInventoryController,
    // AssetsStoresController must be registered before AssetsController so
    // GET/POST/PATCH /assets/stores/* match their handlers instead of being
    // shadowed by AssetsController's GET /assets/:id (ParseUUIDPipe → 400).
    AssetsStoresController,
    AssetsController,
    AssetsAssignmentsController,
    // FR-009 internal cron (internal/cron/asset-stock-advisories); disabled
    // by AssetJourneyAdmissionGuard until a signed profile admits it.
    AssetJourneyAdvisoriesCronController,
  ],
  providers: [
    AssetsService,
    AssetCategoriesService,
    AssetsReadsService,
    AssetInventoryService,
    AssetsStoresService,
    AssetJourneyAdmissionGuard,
    AssetJourneyAcquisitionService,
    AssetJourneyAdvisoriesService,
    AssetJourneyAdvisoriesJob,
    AssetLegacyPatchGuard,
    AssetJourneyClassActivationService,
    AssetJourneyHandoverService,
    AssetJourneyTransitionsService,
    AssetJourneyMaintenanceService,
    AssetJourneyDisposalService,
    AssetJourneyDisposalCorrectionsService,
    AssetJourneyReportsService,
    AssetJourneyCustodyReportService,
    AssetJourneyScanIntentsService,
  ],
  exports: [AssetsService],
})
export class AssetsModule {}
