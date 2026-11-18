import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D3 - in-kind custody request contracts (FR-008).
 *
 * Neither DTO has an amount, tax, receipt or status property: the whitelist
 * pipe (app-setup.ts) refuses those keys with 400. The completion evidence is a
 * reference to independent evidence, never the offer or the acceptance itself.
 */

export class CompleteInKindDto {
  @ApiProperty({
    description: 'Client intent identifier for idempotent replay',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({
    description:
      'Current principal-to-alumnus relationship version, re-checked for this transition (FR-003)',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: 'Independent evidence reference for the custody handover',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  evidence_reference!: string;

  @ApiProperty({
    description: 'Custody actually confirmed by the evidence',
    enum: ['received', 'partially_received'],
  })
  @IsIn(['received', 'partially_received'])
  custody_outcome!: 'received' | 'partially_received';

  @ApiPropertyOptional({
    description: 'Acceptance version the caller last saw (compare-and-swap)',
    minimum: 1,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  expected_version?: number;
}

export class CorrectInKindDto {
  @ApiProperty({
    description: 'Client intent identifier for idempotent replay',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({
    description:
      'Current principal-to-alumnus relationship version, re-checked for this transition (FR-003)',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: 'Why the acceptance is corrected',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    description: 'The actual custody outcome after the correction',
    enum: ['received', 'partially_received', 'not_received'],
  })
  @IsIn(['received', 'partially_received', 'not_received'])
  custody_outcome!: 'received' | 'partially_received' | 'not_received';

  @ApiPropertyOptional({
    description: 'Acceptance version the caller last saw (compare-and-swap)',
    minimum: 1,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  expected_version?: number;
}
