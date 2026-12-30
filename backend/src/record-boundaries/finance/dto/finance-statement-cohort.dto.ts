import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

const DIGEST = /^[0-9a-f]{64}$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;
const FIXED_2 = '^\\d+\\.\\d{2}$';

/** Selects one as-of statement cohort; both ids come from a previous response. */
export class RecordBoundaryStatementCohortSelectorDto {
  @ApiPropertyOptional({
    pattern: '^[0-9a-f]{64}$',
    description:
      'meta.cohortId of the first page; a cohort that changed is refused with FINANCE.STATEMENT.COHORT_STALE',
  })
  @IsOptional()
  @Matches(DIGEST)
  cohort_id?: string;

  @ApiPropertyOptional({
    pattern: '^[0-9a-f]{64}$',
    description: 'meta.sourceVersion of the first page',
  })
  @IsOptional()
  @Matches(DIGEST)
  source_version?: string;

  @ApiPropertyOptional({
    minLength: 3,
    maxLength: 3,
    example: 'KES',
    description: 'Show only this ISO 4217 currency group; never converts',
  })
  @IsOptional()
  @Matches(ISO_CURRENCY)
  currency?: string;
}

export class RecordBoundaryStatementPageQueryDto extends RecordBoundaryStatementCohortSelectorDto {
  @ApiProperty({ enum: ['invoices', 'payments'] })
  @IsIn(['invoices', 'payments'])
  kind!: 'invoices' | 'payments';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last row id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class RecordBoundaryStatementExportDto extends RecordBoundaryStatementCohortSelectorDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; bound with the Idempotency-Key header',
  })
  @IsUUID()
  intent_id!: string;
}

export class RecordBoundaryStatementCurrencyTotalDto {
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalInvoiced!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalPaid!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalOutstanding!: string;
}

export class RecordBoundaryStatementCohortMetaDto {
  @ApiProperty({ type: String, format: 'date-time' }) asOf!: string;
  @ApiProperty({ pattern: '^[0-9a-f]{64}$' }) cohortId!: string;
  @ApiProperty({ pattern: '^[0-9a-f]{64}$' }) sourceVersion!: string;
  @ApiProperty({ type: [String] }) currencies!: string[];
  @ApiProperty({ type: String, nullable: true }) currencyFilter!: string | null;
  @ApiProperty({
    description:
      'Always { capped: false, estimated: false }: the cohort is complete',
  })
  coverage!: { capped: false; estimated: false };
  @ApiProperty({ description: "{ scope: 'school' | 'tenant' }" })
  authorization!: { scope: 'school' | 'tenant' };
}

export class RecordBoundaryStatementPageInfoDto {
  @ApiProperty({ enum: ['invoices', 'payments'] }) kind!: string;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: 'integer' }) returned!: number;
  @ApiProperty({ type: 'integer' }) cohortRowCount!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class RecordBoundaryStatementPageResponseDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
    description:
      'Rows of the requested kind, exact money strings with row currency',
  })
  data!: Record<string, unknown>[];
  @ApiProperty({
    type: () => [RecordBoundaryStatementCurrencyTotalDto],
    description:
      'Cohort-wide totals per currency; never a page subtotal, never summed across currencies',
  })
  totals!: RecordBoundaryStatementCurrencyTotalDto[];
  @ApiProperty({ type: RecordBoundaryStatementPageInfoDto })
  page!: RecordBoundaryStatementPageInfoDto;
  @ApiProperty({ type: RecordBoundaryStatementCohortMetaDto })
  meta!: RecordBoundaryStatementCohortMetaDto;
}

export class RecordBoundaryStatementExportRowsDto {
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  invoices!: Record<string, unknown>[];
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  payments!: Record<string, unknown>[];
}

export class RecordBoundaryStatementExportResponseDto {
  @ApiProperty({ type: RecordBoundaryStatementExportRowsDto })
  data!: RecordBoundaryStatementExportRowsDto;
  @ApiProperty({ type: () => [RecordBoundaryStatementCurrencyTotalDto] })
  totals!: RecordBoundaryStatementCurrencyTotalDto[];
  @ApiProperty({ type: RecordBoundaryStatementCohortMetaDto })
  meta!: RecordBoundaryStatementCohortMetaDto;
}
