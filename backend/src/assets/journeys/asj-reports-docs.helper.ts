import { ApiResponse } from '@nestjs/swagger';
import {
  AssetJourneyMaintenanceReportDto,
  AssetJourneyMissingReportDto,
  AssetJourneyRegisterReportDto,
  AssetJourneyScanBatchResultDto,
  AssetJourneyValuationReportDto,
} from './dto/asj-reports-response.dto';
import { AssetJourneyStockReportDto } from './dto/asj-reports-stock.dto';

/**
 * OpenAPI success responses of the Feature 58 report and scan-intent routes
 * (INV-CONTRACT-023), kept here so asj-reports.controller.ts stays under its
 * line cap. Descriptions are unchanged; each names the DTO its service returns.
 */
export function ApiAssetRegisterReportOk() {
  return ApiResponse({
    status: 200,
    type: AssetJourneyRegisterReportDto,
    description: 'Cohort, completeness and keyset page',
  });
}

export function ApiAssetValuationReportOk() {
  return ApiResponse({
    status: 200,
    type: AssetJourneyValuationReportDto,
    description: 'Currency partitions, never summed across currencies',
  });
}

export function ApiAssetMaintenanceReportOk() {
  return ApiResponse({
    status: 200,
    type: AssetJourneyMaintenanceReportDto,
    description: 'Keyset page',
  });
}

export function ApiAssetMissingReportOk() {
  return ApiResponse({
    status: 200,
    type: AssetJourneyMissingReportDto,
    description: 'Keyset page',
  });
}

export function ApiAssetStockReportOk() {
  return ApiResponse({
    status: 200,
    type: AssetJourneyStockReportDto,
    description:
      'Per item and unit: lots with expiry, bucket sums, committed, open variances',
  });
}

export function ApiAssetScanIntentsCreated() {
  return ApiResponse({
    status: 201,
    type: AssetJourneyScanBatchResultDto,
    description:
      'Per-item APPLIED/DUPLICATE/CONFLICT/STALE_CUSTODY/UNSUPPORTED_VERSION',
  });
}
