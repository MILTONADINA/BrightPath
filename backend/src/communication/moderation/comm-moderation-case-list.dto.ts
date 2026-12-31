import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** features/feature-09 FR-011 / US-09.2: page sizes of the moderation case list. */
export const COMM_MODERATION_CASE_PAGE_DEFAULT = 25;
export const COMM_MODERATION_CASE_PAGE_MAX = 100;

export class CommModerationCaseListQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: COMM_MODERATION_CASE_PAGE_MAX,
    default: COMM_MODERATION_CASE_PAGE_DEFAULT,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === undefined || value === '' ? undefined : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

/**
 * The minimum projection of one case in the list: no reported content, no reporter,
 * author or reviewer identity. `report_id` is the case reference used to open it.
 */
export class CommModerationCaseSummaryDto {
  @ApiProperty({ format: 'uuid', description: 'Case reference' })
  report_id!: string;

  @ApiProperty({ description: 'State derived from the append-only steps' })
  state!: string;

  @ApiProperty() purpose!: string;

  @ApiProperty() reason_code!: string;

  @ApiProperty({
    description:
      'Digest of the reported content; the content itself is not returned',
  })
  evidence_digest!: string;

  @ApiProperty() reported_at!: Date;
}

export class CommModerationCaseListMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Grant approvers only: cases with no school; null when not counted',
  })
  without_school_count?: number | null;
}

export class CommModerationCaseListResponseDto {
  @ApiProperty({ type: [CommModerationCaseSummaryDto], maxItems: 100 })
  data!: CommModerationCaseSummaryDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: CommModerationCaseListMetaDto })
  meta!: CommModerationCaseListMetaDto;
}
