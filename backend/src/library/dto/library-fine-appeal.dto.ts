import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Money as a decimal string, 2 minor places, strictly positive, max 8 whole digits. */
const POSITIVE_MONEY = /^(?!0+(\.0{1,2})?$)\d{1,8}(\.\d{1,2})?$/;

/** BP-LIBRARY-FINE-ASSESS-001: publish the next fine policy version of a school. */
export class PublishFinePolicyDto {
  @ApiProperty({ description: 'School the policy governs', format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'ISO 4217 currency', example: 'KES' })
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    description: 'Headroom cap per source (decimal string, 2 places)',
    example: '500.00',
  })
  @IsString()
  @Matches(POSITIVE_MONEY)
  max_amount_per_source!: string;

  @ApiProperty({
    description: 'Appeal window in days',
    minimum: 1,
    maximum: 365,
  })
  @IsInt()
  @Min(1)
  @Max(365)
  appeal_window_days!: number;

  @ApiProperty({
    description: 'What happens to an appeal filed after the window',
    enum: ['refuse', 'review'],
  })
  @IsIn(['refuse', 'review'])
  late_appeal_rule!: 'refuse' | 'review';

  @ApiProperty({ description: 'Client intent ID (FR-003)', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** BP-LIBRARY-FINE-ASSESS-001: assess one fine against a loan or a loss fact. */
export class AssessFineDto {
  @ApiPropertyOptional({ description: 'Loan the fine is for', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  loan_id?: string;

  @ApiPropertyOptional({
    description: 'Loss fact the fine is for (its loss id)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  loss_id?: string;

  @ApiProperty({ description: 'Amount (decimal string)', example: '50.00' })
  @IsString()
  @Matches(POSITIVE_MONEY)
  amount!: string;

  @ApiProperty({ description: 'Currency; must equal the policy currency' })
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({ description: 'Client intent ID (FR-003)', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** BP-LIBRARY-FINE-APPEAL-001: a dispute of a pending fine. */
export class FileFineAppealDto {
  @ApiProperty({ description: 'Reason for the dispute', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client intent ID (FR-003)', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** BP-LIBRARY-FINE-APPEAL-001: a reasoned decision on an open appeal. */
export class DecideFineAppealDto {
  @ApiProperty({ enum: ['upheld', 'reversed'] })
  @IsIn(['upheld', 'reversed'])
  outcome!: 'upheld' | 'reversed';

  @ApiProperty({ description: 'Reasoned decision', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client intent ID (FR-003)', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
