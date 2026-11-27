import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** Every request names the ADR-006 leaf it acts for; the guard grants it. */
export class InstitutionRulesLeafDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;
}

/** Keyset page: limit default 25, at most 100; cursor is opaque to clients. */
export class InstitutionRulesListQueryDto extends InstitutionRulesLeafDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'next_cursor from the previous page.' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  @Matches(/^[0-9a-f-]+$/i)
  cursor?: string;
}

/** Shared body of every version append: intent, base version, source. */
export class InstitutionRulesVersionWriteDto extends InstitutionRulesLeafDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 0,
    description:
      'The latest version number the caller saw (0 for the first version). A stale value answers 409.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  base_version_no!: number;

  @ApiProperty({
    maxLength: 500,
    description:
      'Reference to the reviewed source document this version transcribes.',
  })
  @IsString()
  @Length(1, 500)
  source_document_ref!: string;
}

/** Decimal carried as an exact string (never a float). */
export const DECIMAL_STRING = /^\d{1,9}(\.\d{1,4})?$/;
