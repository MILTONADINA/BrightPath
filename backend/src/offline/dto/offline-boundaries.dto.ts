import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  OFFLINE_SURFACES,
  OfflineSurface,
} from '../../common/graph-offline-boundaries-policy.helper';

/** Path parameter for GET /offline/boundaries/:surface (feature 27). */
export class OfflineBoundariesSurfaceParamDto {
  @ApiProperty({ enum: OFFLINE_SURFACES })
  @IsIn(OFFLINE_SURFACES as unknown as string[])
  surface!: OfflineSurface;
}

/** One admitted offline journey of a surface; never carries tenant data. */
export class OfflineBoundariesJourneyDto {
  @ApiProperty()
  journey_id!: string;

  @ApiProperty()
  catalogue_operation_id!: string;

  @ApiProperty()
  custody_class!: string;

  @ApiProperty()
  retention_rule!: string;

  @ApiProperty()
  purge_rule!: string;
}

/**
 * Boundary manifest for one surface under the compiled release profile. In
 * FIRST_SCHOOL_PORTAL_V1 `retains_nothing` is true and `journeys` is empty on
 * every surface (profile section 6, LB-18).
 */
export class OfflineBoundariesManifestDto {
  @ApiProperty()
  profile_id!: string;

  @ApiProperty({ enum: OFFLINE_SURFACES })
  surface!: OfflineSurface;

  @ApiProperty({ enum: ['off', 'on'] })
  pwa_mode!: 'off' | 'on';

  @ApiProperty({
    description: 'True when the surface may retain nothing offline.',
  })
  retains_nothing!: boolean;

  @ApiProperty({ type: [OfflineBoundariesJourneyDto], maxItems: 100 })
  journeys!: OfflineBoundariesJourneyDto[];
}
