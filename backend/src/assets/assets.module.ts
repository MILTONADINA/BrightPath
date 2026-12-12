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
import { AssetJourneyAlertsController } from './journeys/asj-alerts.controller';
import { AssetJourneyAlertsService } from './journeys/asj-alerts.service';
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
import { AssetCustodyService } from './asset-custody.service';
import { AssetCustodyController } from './asset-custody.controller';
import { AssetOwnershipService } from './asset-ownership.service';
import { AssetOwnershipController } from './asset-ownership.controller';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { AssetStockCountsService } from './asset-stock-counts.service';
import { AssetStockCountsController } from './asset-stock-counts.controller';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import { AssetPolicyVersionsController } from './asset-policy-versions.controller';
import { AssetStockModelService } from './asset-stock-model.service';
import { AssetStockModelController } from './asset-stock-model.controller';
import { AssetStockModelLedgerController } from './asset-stock-model-ledger.controller';
import { AssetAcquisitionService } from './asset-acquisition.service';
import { AssetEvidenceController } from './asset-evidence.controller';
import { AssetStockReconciliationController } from './asset-stock-reconciliation.controller';
import { AssetStockReconciliationService } from './asset-stock-reconciliation.service';
import { AssetMaintenanceController } from './asset-maintenance.controller';
import { AssetMaintenanceService } from './asset-maintenance.service';
import { AssetAccountingPolicyController } from './asset-accounting-policy.controller';
import { AssetAccountingPolicyService } from './asset-accounting-policy.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    // FR-009/FR-011: ledger, reservations, balance, counts, corrections. Its
    // literal POST /assets/stores/reservations must precede the journey
    // custody controller's dynamic POST /assets/:id/reservations.
    AssetStockLedgerController,
    // Feature 58 journey controllers carry literal routes (assets/receipts,
    // assets/handovers, assets/disposals, assets/reports/*, assets/stores/
    // advisories); register them before the dynamic /assets/:id handlers.
    AssetJourneyAcquisitionController,
    // FR-016: GET /assets/stores/alerts (advisory, admission-gated).
    AssetJourneyAlertsController,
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
    AssetStockCountsController,
    // FR-009: POST /assets/stores/projection/reconcile, before AssetsController.
    AssetStockReconciliationController,
    // FR-002/FR-013: policy versions and approval declarations.
    AssetPolicyVersionsController,
    // FR-002: POST /assets/accounting-policy-versions.
    AssetAccountingPolicyController,
    // FR-007: POST /assets/custody-handovers, before AssetsController's /:id routes.
    AssetCustodyController,
    // FR-008: POST /assets/ownership-transfers and its approval route.
    AssetOwnershipController,
    // Feature 59 US-59.1/59.2/59.4: GET /assets/register, valuation, custody
    // history, handover outcomes and stock ledger reads, before /assets/:id.
    AssetStockModelController,
    AssetStockModelLedgerController,
    // FR-004/FR-005: GET /assets/:id/acquisitions, GET /assets/:id/condition-history,
    // POST /assets/:id/condition-events.
    AssetEvidenceController,
    // FR-006: GET /assets/:id/maintenance (work orders + completion chains).
    AssetMaintenanceController,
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
    AssetJourneyAlertsService,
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
    AssetCustodyService,
    AssetOwnershipService,
    AssetStockLedgerService,
    AssetStockCountsService,
    AssetPolicyVersionsService,
    AssetStockModelService,
    AssetAcquisitionService,
    AssetStockReconciliationService,
    AssetMaintenanceService,
    AssetAccountingPolicyService,
  ],
  exports: [AssetsService],
})
export class AssetsModule {}
