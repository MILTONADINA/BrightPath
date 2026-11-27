import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Renditions the platform can serve. Only the original bytes exist: no
 * thumbnail/preview pipeline is specified, so any other variant is refused.
 */
export const FILE_READ_VARIANTS = ['original'] as const;
export type FileReadVariant = (typeof FILE_READ_VARIANTS)[number];

/** Upper bound on chunk indexes (bounded transfer; FR-010 / 0404-R01). */
export const FILE_READ_MAX_CHUNK_INDEX = 100_000;

/** GET /files/:id/read query (FR-010). */
export class DurableProcessReadFileQueryDto {
  @ApiProperty({ enum: FILE_READ_VARIANTS, default: 'original' })
  @IsIn(FILE_READ_VARIANTS as unknown as string[])
  variant!: FileReadVariant;

  @ApiPropertyOptional({
    description:
      'PROXY mode only: zero-based chunk index. Each chunk request is a declared ' +
      'authorization boundary; omit it to receive the read envelope.',
    minimum: 0,
    maximum: FILE_READ_MAX_CHUNK_INDEX,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(FILE_READ_MAX_CHUNK_INDEX)
  chunk?: number;

  @ApiPropertyOptional({
    description:
      'PROXY mode only: object_version from the envelope. Required with `chunk`; ' +
      'a mismatch means the object was substituted and the chunk is refused.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9+/=:_-]{1,128}$/)
  version?: string;
}

export class DurableProcessReadCapabilityDto {
  @ApiProperty({ description: 'Short-lived provider URL (never persist it)' })
  url!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;
}

export class DurableProcessReadBoundaryDto {
  @ApiProperty({ enum: ['CAPABILITY_EXPIRY', 'CHUNK'] })
  kind!: 'CAPABILITY_EXPIRY' | 'CHUNK';

  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  at!: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  chunk_bytes!: number | null;
}

export class DurableProcessReadResidualExposureDto {
  @ApiProperty({
    description:
      'Bytes already delivered, buffered or in flight before revocation takes ' +
      'effect cannot be recalled.',
  })
  non_recallable!: true;

  @ApiProperty()
  statement!: string;
}

/** 200 read envelope: `{mode: CAPABILITY|PROXY, ...}` (FR-010). */
export class DurableProcessReadEnvelopeDto {
  @ApiProperty({ enum: ['CAPABILITY', 'PROXY'] })
  mode!: 'CAPABILITY' | 'PROXY';

  @ApiProperty({ format: 'uuid' })
  object_id!: string;

  @ApiProperty({ description: 'Checksum-bound object version' })
  object_version!: string;

  @ApiProperty({ enum: FILE_READ_VARIANTS })
  variant!: FileReadVariant;

  @ApiProperty()
  bytes!: number;

  @ApiProperty()
  content_type!: string;

  @ApiPropertyOptional({
    type: DurableProcessReadCapabilityDto,
    nullable: true,
  })
  capability!: DurableProcessReadCapabilityDto | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  chunk_count!: number | null;

  @ApiProperty({ type: DurableProcessReadBoundaryDto })
  next_check!: DurableProcessReadBoundaryDto;

  @ApiProperty({ type: DurableProcessReadResidualExposureDto })
  residual_exposure!: DurableProcessReadResidualExposureDto;
}
