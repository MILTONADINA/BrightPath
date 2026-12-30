import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { FINANCE_DUE_CONSEQUENCES } from './finance-due-policy-evaluator';

/**
 * Record one version of a school's approved due policy (FR-017). Every
 * decision is optional so an incomplete policy can be recorded, but an absent
 * decision means no overdue label, reminder, penalty or restriction. Only an
 * overdue label and a reminder can ever be allowed; penalties and education or
 * safeguarding restrictions are not part of the vocabulary.
 */
export class FinanceDuePolicyRecordDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Current version when superseding; omit for the first',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 366, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(366)
  grace_days?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 366, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(366)
  notice_days?: number;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  fairness_rule_ref?: string;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  partial_value_rule_ref?: string;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  dispute_rule_ref?: string;

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  appeal_rule_ref?: string;

  @ApiProperty({ enum: FINANCE_DUE_CONSEQUENCES, isArray: true })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(FINANCE_DUE_CONSEQUENCES.length)
  @IsIn(FINANCE_DUE_CONSEQUENCES, { each: true })
  allowed_consequences!: string[];

  @ApiProperty({
    maxLength: 120,
    description: 'Reference of the school-signed policy this version encodes',
  })
  @IsString()
  @Length(1, 120)
  approval_reference!: string;
}

export class FinanceDuePolicyCurrentQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class FinanceDuePolicyResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) policy_key!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['current', 'superseded'] }) status!: string;
  @ApiProperty({ nullable: true, type: Number }) grace_days!: number | null;
  @ApiProperty({ nullable: true, type: Number }) notice_days!: number | null;
  @ApiProperty({ nullable: true, type: String })
  fairness_rule_ref!: string | null;
  @ApiProperty({ nullable: true, type: String })
  partial_value_rule_ref!: string | null;
  @ApiProperty({ nullable: true, type: String })
  dispute_rule_ref!: string | null;
  @ApiProperty({ nullable: true, type: String })
  appeal_rule_ref!: string | null;
  @ApiProperty({ enum: FINANCE_DUE_CONSEQUENCES, isArray: true })
  allowed_consequences!: string[];
  @ApiProperty() approval_reference!: string;
  @ApiProperty({
    type: [String],
    description: 'Decisions still missing; any entry means no consequence',
  })
  missing_decisions!: string[];
}

export class FinanceDuePolicyCurrentResponseDto {
  @ApiProperty({ type: FinanceDuePolicyResponseDto, nullable: true })
  policy!: FinanceDuePolicyResponseDto | null;
}

export class FinanceDueEvaluationResponseDto {
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty() overdue_label!: boolean;
  @ApiProperty() reminder!: boolean;
  @ApiProperty({ description: 'Always false' }) penalty!: false;
  @ApiProperty({ type: [String], description: 'Always empty' })
  restrictions!: [];
  @ApiProperty({ format: 'date', nullable: true, type: String })
  school_local_date!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty() needs_review!: boolean;
}
