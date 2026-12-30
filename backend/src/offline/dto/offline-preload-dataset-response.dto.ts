import { ApiProperty } from '@nestjs/swagger';
import {
  PRELOAD_STALE_REASONS,
  PRELOAD_UNAVAILABLE_REASONS,
} from '../offline-preload.types';

/**
 * Response shape of `GET /offline/preload/datasets/:datasetId`
 * (INV-CONTRACT-023): exactly `PreloadDatasetPolicy`
 * (offline-preload.types.ts) as `OfflinePreloadDatasetService.describe`
 * builds it. Carries no tenant data.
 */
export class PreloadDatasetPolicyView {
  @ApiProperty({ type: String }) dataset_id!: string;
  @ApiProperty({ type: 'integer' }) schema_version!: number;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Owner-decided maximum age in hours; null while unset',
  })
  max_age_hours!: number | null;
  @ApiProperty({ type: String, enum: ['AVAILABLE', 'UNAVAILABLE'] })
  status!: string;
  @ApiProperty({
    type: String,
    isArray: true,
    enum: [...PRELOAD_UNAVAILABLE_REASONS, ...PRELOAD_STALE_REASONS],
  })
  reasons!: string[];
}
