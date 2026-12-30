import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../../common/dto/query-int.transform';

/** A positive chain sequence as a decimal string (bigint-safe on the wire). */
const SEQUENCE = /^[1-9][0-9]{0,18}$/;

/**
 * GET /audit/events (feature 15 `AuditSearchQueryDto`). Keyset pagination on
 * the per-tenant chain sequence; default 25, at most 100. Unknown keys are
 * refused by the global validation pipe.
 */
export class DurableProcessAuditEventsQueryDto {
  @ApiPropertyOptional({
    description:
      'Tenant to search. Required for a platform operator; ignored for a school administrator (their JWT tenant is used).',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({
    description:
      'School (ADR-006 leaf organization). Required when a school administrator holds roles in more than one school.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({
    description: 'Earliest occurred_at (inclusive), ISO 8601',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    description: 'Latest occurred_at (exclusive), ISO 8601',
  })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({
    description: 'Catalogue operation id',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  catalogue_operation_id?: string;

  @ApiPropertyOptional({ description: 'Principal id', maxLength: 128 })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  principal_id?: string;

  @ApiPropertyOptional({
    description:
      'Opaque cursor returned as meta.next_cursor by the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Page size (1-100, default 25)',
    type: 'integer',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;
}

/** GET /platform/audit/integrity (feature 15 `IntegrityQueryDto {range}`). */
export class DurableProcessAuditIntegrityQueryDto {
  @ApiProperty({
    description: 'Tenant whose chain is verified',
    format: 'uuid',
  })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({
    description: 'First sequence of the range (inclusive), decimal string',
    example: '1',
  })
  @IsString()
  @Matches(SEQUENCE)
  from_sequence!: string;

  @ApiProperty({
    description:
      'Last sequence of the range (inclusive), decimal string. At most 50000 facts per request.',
    example: '1000',
  })
  @IsString()
  @Matches(SEQUENCE)
  to_sequence!: string;

  @ApiPropertyOptional({
    description:
      'Externally retained checkpoint sequence (export manifest or backup receipt). Send with checkpoint_hash.',
  })
  @IsOptional()
  @IsString()
  @Matches(SEQUENCE)
  checkpoint_sequence?: string;

  @ApiPropertyOptional({
    description:
      'Chain hash recorded at checkpoint_sequence (64 lowercase hex)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  checkpoint_hash?: string;
}
