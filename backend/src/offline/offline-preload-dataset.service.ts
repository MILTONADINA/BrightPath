import { Injectable, NotFoundException } from '@nestjs/common';
import {
  PRELOAD_DATASET_ID,
  PRELOAD_DATASET_MAX_AGE_HOURS,
  PRELOAD_DATASET_SCHEMA_VERSION,
} from './offline-preload-dataset.helper';
import type { PreloadDatasetPolicy } from './offline-preload.types';

/**
 * Answers what the named staff preload dataset is before a device downloads it
 * (FR-001, BP-OFFLINE-PRELOAD-001): its id, schema version and the owner-decided
 * expiry. The expiry value is an owner decision with no default, so while it is
 * unset the dataset is UNAVAILABLE with EXPIRY_POLICY_UNSET and no device may
 * treat a download as current. A dataset id outside the closed list is a 404.
 */
@Injectable()
export class OfflinePreloadDatasetService {
  describe(datasetId: string): PreloadDatasetPolicy {
    if (datasetId !== PRELOAD_DATASET_ID) {
      throw new NotFoundException('Dataset not found');
    }
    const expiryDecided =
      PRELOAD_DATASET_MAX_AGE_HOURS !== null &&
      PRELOAD_DATASET_MAX_AGE_HOURS > 0;
    return {
      dataset_id: PRELOAD_DATASET_ID,
      schema_version: PRELOAD_DATASET_SCHEMA_VERSION,
      max_age_hours: PRELOAD_DATASET_MAX_AGE_HOURS,
      status: expiryDecided ? 'AVAILABLE' : 'UNAVAILABLE',
      reasons: expiryDecided ? [] : ['EXPIRY_POLICY_UNSET'],
    };
  }
}
