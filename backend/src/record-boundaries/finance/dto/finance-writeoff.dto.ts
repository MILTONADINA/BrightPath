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

const MONEY = /^(0|[1-9][0-9]{0,12})\.[0-9]{2}$/;
const FIXED_2 = '^\\d+\\.\\d{2}$';

/**
 * Prepare one exact write-off of an outstanding obligation (FR-019). The
 * preparer states the settled amount they saw; a payment that landed since is
 * refused with FINANCE.WRITEOFF.CONCURRENT_PAYMENT instead of being silently
 * absorbed.
 */
export class RecordBoundaryWriteoffPrepareDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same preparation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The obligation (invoice) to write down',
  })
  @IsUUID()
  invoice_id!: string;

  @ApiProperty({
    type: String,
    pattern: FIXED_2,
    example: '1500.00',
    description: 'Exact amount in the invoice currency',
  })
  @Matches(MONEY, {
    message: 'amount must be an exact decimal string with two places',
  })
  amount!: string;

  @ApiProperty({
    minLength: 3,
    maxLength: 3,
    example: 'KES',
    description: 'Must equal the invoice currency; never converted',
  })
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    type: String,
    pattern: FIXED_2,
    description: 'amount_paid of the invoice as the preparer saw it',
  })
  @Matches(MONEY)
  expected_amount_paid!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}

/** Approve a prepared write-off. The approver must not be the preparer. */
export class RecordBoundaryWriteoffApproveDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same approval',
  })
  @IsUUID()
  intent_id!: string;
}

export class RecordBoundaryWriteoffListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  invoice_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last write-off id of the previous page',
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

export class RecordBoundaryWriteoffResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) amount!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ enum: ['PREPARED', 'APPROVED'] }) state!:
    'PREPARED' | 'APPROVED';
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) basis_total_amount!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) basis_amount_paid!: string;
  @ApiProperty({ format: 'uuid' }) prepared_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) prepared_at!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) approved_by!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: string | null;
}

export class RecordBoundaryWriteoffPageDto {
  @ApiProperty({ type: () => [RecordBoundaryWriteoffResponseDto] })
  data!: RecordBoundaryWriteoffResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}
