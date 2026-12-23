import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PAYROLL_AMOUNT_PATTERN } from '../payroll/payroll-money';
import type { PayrollRuleSet } from '../payroll/payroll-policy';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

export class PayrollAmountDto {
  @ApiProperty({ example: '1000.00', description: 'Exact decimal string' })
  @IsString()
  @Matches(PAYROLL_AMOUNT_PATTERN)
  amount!: string;

  @ApiProperty({ example: 'USD' })
  @IsString()
  @Matches(CURRENCY)
  currency!: string;
}

export class PayrollAdjustmentDto extends PayrollAmountDto {
  @ApiProperty({ example: 'overtime-2026-11' })
  @IsString()
  @MaxLength(64)
  id!: string;
}

export class PayrollMemberDto {
  @ApiProperty({ format: 'uuid', description: 'Staff record id of the school' })
  @IsString()
  @MaxLength(64)
  employeeId!: string;

  @ApiProperty() @IsString() @MaxLength(64) employmentVersionId!: string;
  @ApiProperty() @IsString() @MaxLength(64) compensationVersionId!: string;
  @ApiProperty() @IsString() @MaxLength(128) inputsDigest!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  userId?: string | null;

  @ApiProperty({ type: PayrollAmountDto })
  @ValidateNested()
  @Type(() => PayrollAmountDto)
  base!: PayrollAmountDto;

  @ApiProperty({ type: [PayrollAdjustmentDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PayrollAdjustmentDto)
  adjustments!: PayrollAdjustmentDto[];
}

export class PayrollGrantDto {
  @ApiProperty() @IsString() @MaxLength(64) principalId!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  capabilities!: string[];
}

export class PayrollRunCreateDto {
  @ApiProperty() @IsUUID() organizationId!: string;
  @ApiProperty({ example: 'ZA' }) @Matches(/^[A-Z]{2}$/) countryCode!: string;
  @ApiProperty({ example: 'ZAR' }) @Matches(CURRENCY) currency!: string;
  @ApiProperty({ example: '2026-11-01' })
  @Matches(ISO_DATE)
  periodStart!: string;
  @ApiProperty({ example: '2026-11-30' }) @Matches(ISO_DATE) periodEnd!: string;

  @ApiProperty({
    type: [Object],
    description:
      'Candidate employer-country rule sets. The resolver refuses unapproved, expired, incomplete or unprovenanced sets.',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  ruleSets!: PayrollRuleSet[];

  @ApiProperty({ type: [PayrollMemberDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PayrollMemberDto)
  members!: PayrollMemberDto[];

  @ApiProperty({ type: [PayrollGrantDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PayrollGrantDto)
  grants!: PayrollGrantDto[];
}

export class PayrollSourceChangeDto {
  @ApiProperty({ type: [PayrollMemberDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PayrollMemberDto)
  members!: PayrollMemberDto[];
}

export class PayrollAcceptanceDto {
  @ApiProperty() @IsString() @MaxLength(128) batchId!: string;
  @ApiProperty() @IsString() @MaxLength(128) evidenceRef!: string;
  @ApiProperty({ enum: ['SANDBOX', 'LIVE'] })
  @IsIn(['SANDBOX', 'LIVE'])
  environment!: 'SANDBOX' | 'LIVE';
  @ApiProperty({
    description: 'HMAC-SHA256 over batchId|evidenceRef|environment',
  })
  @IsString()
  @MaxLength(128)
  signature!: string;

  @ApiPropertyOptional({
    description:
      'FR-009: instructions this partial acknowledgement accepts; omitted ones stay indeterminate. Signed with the statement. Absent means the whole batch.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  acceptedInstructionIds?: string[];
}

export class PayrollReturnDto {
  @ApiProperty({
    description: 'Replay key: the same return is recorded once (FR-019)',
  })
  @IsString()
  @MaxLength(128)
  returnId!: string;

  @ApiProperty({ description: 'Instruction the bank returned' })
  @IsString()
  @MaxLength(256)
  instructionId!: string;

  @ApiProperty() @IsString() @MaxLength(128) evidenceRef!: string;

  @ApiProperty({ enum: ['SANDBOX', 'LIVE'] })
  @IsIn(['SANDBOX', 'LIVE'])
  environment!: 'SANDBOX' | 'LIVE';

  @ApiProperty({
    description: 'HMAC-SHA256 over return:<returnId>|evidenceRef|environment',
  })
  @IsString()
  @MaxLength(128)
  signature!: string;
}

export class PayrollAggregateQueryDto {
  @ApiProperty({
    example: 'payroll.bank_file',
    description:
      'Purpose the aggregate is requested for; only "payroll" is served (FR-028)',
  })
  @IsString()
  @MaxLength(64)
  purpose!: string;
}
