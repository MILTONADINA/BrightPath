import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

class TvetApprovalDraftDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) reason!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_ref!: string;
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_until?: string;
}

/** J160 (feature 91 FR-017, FR-018): one competency rule version. */
export class TvetRuleRequestDto extends TvetApprovalDraftDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() programme_id!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(100) rule_key!: string;
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  base_version!: number;
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  certification_rule_version_id!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  accreditor_ref!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  mapping_evidence_ref!: string;
  /** The institution's rule as it stands; the domain parser judges it. */
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  definition!: Record<string, unknown>;
}

/** J162: void one recorded component outcome. */
export class TvetInvalidationRequestDto extends TvetApprovalDraftDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() outcome_id!: string;
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  expected_rule_version_id!: string;
}
