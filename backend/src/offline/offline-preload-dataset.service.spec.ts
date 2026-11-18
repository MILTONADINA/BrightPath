import { NotFoundException } from '@nestjs/common';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';
import {
  PRELOAD_DATASET_ID,
  PRELOAD_DATASET_MAX_AGE_HOURS,
  PRELOAD_DATASET_SCHEMA_VERSION,
} from './offline-preload-dataset.helper';

// FR-001 (BP-OFFLINE-PRELOAD-001): the named dataset's identity, schema version
// and owner-decided expiry are answered through the real service.

describe('FR-001 named preload dataset policy', () => {
  const service = new OfflinePreloadDatasetService();

  it('FR-001: names the dataset, its schema version and the owner expiry (unset: UNAVAILABLE, never a guessed number)', () => {
    expect(service.describe(PRELOAD_DATASET_ID)).toEqual({
      dataset_id: 'staff_offline_preload',
      schema_version: PRELOAD_DATASET_SCHEMA_VERSION,
      max_age_hours: PRELOAD_DATASET_MAX_AGE_HOURS,
      status: 'UNAVAILABLE',
      reasons: ['EXPIRY_POLICY_UNSET'],
    });
    // Owner decision pending: no default is invented.
    expect(PRELOAD_DATASET_MAX_AGE_HOURS).toBeNull();
  });

  it('FR-001: a dataset id outside the closed list is a 404, never a descriptor', () => {
    expect(() => service.describe('students_everything')).toThrow(
      NotFoundException,
    );
    expect(() => service.describe('')).toThrow(NotFoundException);
  });
});
