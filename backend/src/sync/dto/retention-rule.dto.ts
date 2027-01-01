import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * J203 / BM-345 (FR-032, addition): the closed lawful-basis list is
 * PROVISIONAL until the owner reviews it; the period presets on the form.
 */
export const LAWFUL_BASES = [
  'LEGAL_OBLIGATION',
  'LEGITIMATE_INTEREST',
  'CONSENT',
  'PUBLIC_INTEREST',
] as const;

export class DraftRetentionRuleDto {
  @ApiProperty({
    minimum: 1,
    maximum: 30,
    description: 'The retention period in whole days; the form presets 7.',
  })
  @IsInt()
  @Min(1)
  @Max(30)
  period_days!: number;

  @ApiProperty({ enum: LAWFUL_BASES })
  @IsIn(LAWFUL_BASES as readonly string[])
  lawful_basis!: string;

  @ApiProperty({
    maxLength: 300,
    description: 'The short reason for the basis.',
  })
  @IsString()
  @MaxLength(300)
  @Matches(/\S/)
  basis_reason!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class PublishRetentionRuleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  rule_id!: string;

  @ApiProperty({
    minimum: 1,
    description: 'The reviewed version; a changed rule conflicts.',
  })
  @IsInt()
  @Min(1)
  reviewed_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class TerminateRetentionRuleDto {
  @ApiProperty({
    maxLength: 300,
    description: 'The reason the published rule ends.',
  })
  @IsString()
  @MaxLength(300)
  @Matches(/\S/)
  reason!: string;

  @ApiProperty({
    minimum: 1,
    description: 'The published version the person saw.',
  })
  @IsInt()
  @Min(1)
  reviewed_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
