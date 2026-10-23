import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';
import {
  IsString,
  IsOptional,
  IsInt,
  IsUUID,
  IsIn,
  MaxLength,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';
import { LibraryIntentDto } from './library-intent.dto';

// justified: amount_minor is an exact INTEGER count of minor currency units
// (FR-009, SC-005), never a float.
export class AssessLibraryFineDto extends LibraryIntentDto {
  @ApiProperty({ enum: ['LOAN', 'LOSS'] })
  @IsIn(['LOAN', 'LOSS'])
  source_kind!: 'LOAN' | 'LOSS';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  source_id!: string;

  @ApiProperty({
    type: 'integer',
    description: 'Exact integer minor units of `currency`',
    minimum: 1,
    maximum: 2000000000,
  })
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  amount_minor!: number; // justified: exact integer minor currency units (FR-009), never a float

  @ApiProperty({
    example: 'KES',
    description:
      'ISO 4217 code from the platform supported-currency catalogue (backend/src/common/iso-currency.ts); case-insensitive, normalised to upper case. An unsupported code is rejected with 400.',
    minLength: 3,
    maxLength: 3,
    pattern: '^[A-Za-z]{3}$',
  })
  @IsCanonicalCurrencyCode()
  currency!: string;

  @ApiProperty({
    description: 'An approved fine policy version',
    maxLength: 64,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  policy_version!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class FileLibraryFineAppealDto extends LibraryIntentDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reasoning!: string;
}

export class DecideLibraryFineAppealDto extends LibraryIntentDto {
  @ApiProperty({ enum: ['UPHOLD', 'REVERSE'] })
  @IsIn(['UPHOLD', 'REVERSE'])
  decision!: 'UPHOLD' | 'REVERSE';

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reasoning!: string;
}
