import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const UX_JOURNEYS_PROJECTION_SURFACES = [
  'portal',
  'native',
  'pwa',
] as const;
export type UxJourneysProjectionSurface =
  (typeof UX_JOURNEYS_PROJECTION_SURFACES)[number];

/** GET /me/capabilities query: keyset page of at most 100 operations. */
export class UxJourneysCapabilitiesQueryDto {
  @ApiProperty({ enum: UX_JOURNEYS_PROJECTION_SURFACES })
  @IsIn(UX_JOURNEYS_PROJECTION_SURFACES)
  surface!: UxJourneysProjectionSurface;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  limit?: number = 25;

  @ApiPropertyOptional({
    description: 'Opaque cursor: the last operation id of the previous page',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  after?: string;
}

export class UxJourneysCapabilityItemDto {
  @ApiProperty({ description: 'Catalogue operation id' })
  operation_id!: string;

  @ApiProperty({ enum: ['ADMITTED'] })
  release_state!: 'ADMITTED';

  @ApiProperty({ example: 'admitted' })
  reason_code!: string;
}

export class UxJourneysPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
  @ApiProperty({
    description:
      'True when the page answers the whole scoped read; false is never rendered as empty',
  })
  complete!: boolean;
}

export class UxJourneysCapabilityProjectionDto {
  @ApiProperty({ enum: ['ADMITTED', 'AUTHORITY_UNAVAILABLE'] })
  release_state!: 'ADMITTED' | 'AUTHORITY_UNAVAILABLE';

  @ApiProperty({
    description:
      'Why the projection is what it is (release_authority_unavailable while no signed profile exists)',
  })
  reason_code!: string;

  @ApiProperty({ enum: UX_JOURNEYS_PROJECTION_SURFACES })
  surface!: UxJourneysProjectionSurface;

  @ApiProperty({ type: [UxJourneysCapabilityItemDto], maxItems: 100 })
  items!: UxJourneysCapabilityItemDto[];

  /** INV-VERIFY-202: cursor paged by operation id over live grants. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: UxJourneysPageMetaDto })
  meta!: UxJourneysPageMetaDto;
}
