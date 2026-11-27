import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Body of POST /lms/materials/:id/{review,publish,withdraw}. */
export class LmsMaterialTransitionDto {
  @ApiProperty({
    minimum: 0,
    description:
      'Version the caller last saw (compare-and-set). A stale value answers 409.',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id: a retry with the same id returns the original outcome.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason?: string;
}

/** Body of PATCH /lms/materials/:id (edit a draft). Anchors and sources are immutable. */
export class LmsMaterialDraftEditDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version!: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ maxLength: 10000 })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiPropertyOptional({ maxLength: 35 })
  @IsOptional()
  @IsString()
  @MaxLength(35)
  description_locale?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  category?: string;
}

/** Query of GET /lms/materials/:id/versions (keyset, newest first). */
export class LmsMaterialVersionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Exclusive version_no cursor.',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(2147483647)
  after?: number;
}

/** One immutable publication version. */
export class LmsMaterialVersionDto {
  @ApiProperty() version_no!: number;
  @ApiProperty() state!: string;
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty() actor_authority_version!: string;
  @ApiProperty() audience_rule_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() created_at!: string;
}

export class LmsMaterialVersionsPageDto {
  @ApiProperty({ type: [LmsMaterialVersionDto] })
  data!: LmsMaterialVersionDto[];
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: Number }) nextCursor!: number | null;
}

/** Outcome of a publication transition. */
export class LmsMaterialPublicationOutcomeDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() version_no!: number;
}
