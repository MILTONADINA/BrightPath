import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { FinanceAdjustmentsMoneyDto } from './finance-adjustments-settlement.dto';
import {
  PayerText,
  PAYER_TEXT_MAX_LENGTH,
} from './finance-adjustments-payer.decorator';

export const REPORT_KINDS = ['settlements'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export class FinanceAdjustmentsReportKindParamDto {
  @ApiProperty({ enum: REPORT_KINDS })
  @IsIn(REPORT_KINDS)
  kind!: ReportKind;
}

/** GET /finance/ledger-reports/:kind (BP-FIN-VIEW-001). */
export class FinanceAdjustmentsReportQueryDto {
  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Cohort as-of time; defaults to the server time of the first page',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  as_of?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last settlement id of the previous page)',
  })
  @IsOptional()
  @IsUUID('4')
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  payer_ref?: string;

  @ApiPropertyOptional({
    maxLength: PAYER_TEXT_MAX_LENGTH,
    description: 'Exact payer text of the settlement, case-sensitive',
  })
  @IsOptional()
  @PayerText()
  payer_text?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  student_id?: string;
}

export class FinanceAdjustmentsCurrencyGroupDto {
  @ApiProperty() currency!: string;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  settled!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  approved_adjustments!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  net_settled!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  pending_adjustments!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({
    nullable: true,
    type: FinanceAdjustmentsMoneyDto,
    description: 'Untracked: no dispute facts exist yet',
  })
  disputed!: null;
  @ApiProperty({
    nullable: true,
    type: FinanceAdjustmentsMoneyDto,
    description: 'Untracked: no provider facts exist yet',
  })
  indeterminate!: null;
}

export class FinanceAdjustmentsReportRowDto {
  @ApiProperty({ format: 'uuid' }) settlement_id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty() reference!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  payer_ref!: string | null;
  @ApiProperty({ type: String, nullable: true })
  payer_text!: string | null;
  @ApiProperty() captured_on!: string;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  money!: FinanceAdjustmentsMoneyDto;
}

export class FinanceAdjustmentsReportResponseDto {
  @ApiProperty({
    enum: ['SNAPSHOT'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): every page reads the cohort fixed by as_of',
  })
  pagination!: 'SNAPSHOT';
  @ApiProperty() as_of!: string;
  @ApiProperty() source_version!: string;
  @ApiProperty() cohort_digest!: string;
  @ApiProperty() settlement_count!: number;
  @ApiProperty({
    type: [FinanceAdjustmentsCurrencyGroupDto],
    description: 'Totals over the COMPLETE cohort, not the page',
  })
  currency_groups!: FinanceAdjustmentsCurrencyGroupDto[];
  @ApiProperty({ type: [String] }) untracked_states!: string[];
  @ApiProperty({ type: [FinanceAdjustmentsReportRowDto] })
  rows!: FinanceAdjustmentsReportRowDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) next_cursor!:
    string | null;
  @ApiProperty({
    enum: ['COMPLETE'],
    description: 'Totals completeness; paging never truncates a total',
  })
  completeness!: 'COMPLETE';
}

/** POST /finance/exports (BP-FIN-EXPORT-001). */
export class FinanceAdjustmentsGenerateExportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: REPORT_KINDS })
  @IsIn(REPORT_KINDS)
  kind!: ReportKind;

  @ApiProperty({
    format: 'date-time',
    description: 'As-of time of the cohort to snapshot',
  })
  @IsISO8601({ strict: true })
  as_of!: string;

  @ApiProperty({
    minLength: 3,
    maxLength: 200,
    description: 'Declared purpose of the disclosure',
  })
  @IsString()
  @Length(3, 200)
  purpose!: string;

  @ApiProperty({
    description: 'Preparer acknowledges downloaded bytes cannot be recalled',
  })
  @IsBoolean()
  @Equals(true)
  irreversible_disclosure_acknowledged!: boolean;
}

export class FinanceAdjustmentsExportResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['ready', 'expired', 'revoked'] }) state!: string;
  @ApiProperty() as_of!: string;
  @ApiProperty() cohort_digest!: string;
  @ApiProperty() row_count!: number;
  @ApiProperty() download_expires_at!: string;
  @ApiProperty() disclosure!: string;
  @ApiProperty() replayed!: boolean;
}

export class FinanceAdjustmentsExportSnapshotDto extends FinanceAdjustmentsExportResponseDto {
  @ApiProperty({ type: [FinanceAdjustmentsCurrencyGroupDto] })
  currency_groups!: FinanceAdjustmentsCurrencyGroupDto[];
  @ApiProperty({ type: [FinanceAdjustmentsReportRowDto] })
  rows!: FinanceAdjustmentsReportRowDto[];
}
