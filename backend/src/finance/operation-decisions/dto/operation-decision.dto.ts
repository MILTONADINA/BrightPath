import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** PROVISIONAL (J196): only the money family is governed by this route. */
export const MONEY_OPERATIONS = [
  'COLLECTION',
  'REFUND',
  'PAYOUT',
  'MANDATE',
  'TOKENIZE',
  'PROMPT',
] as const;

export const DECISION_PROVIDERS = [
  'mpesa',
  'mtn',
  'airtel',
  'stripe',
  'paystack',
  'flutterwave',
];

export class OperationDecisionDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: MONEY_OPERATIONS })
  @IsIn(MONEY_OPERATIONS)
  operation!: string;

  /** The exact ids the money gates match; anything else would admit nothing. */
  @ApiProperty({ enum: DECISION_PROVIDERS })
  @IsIn(DECISION_PROVIDERS)
  provider!: string;

  @ApiProperty({ maxLength: 60 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  product_version!: string;

  @ApiProperty({
    maxLength: 120,
    description: 'Reference only, never a secret',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  account_ref!: string;

  /** PROVISIONAL: LIVE is refused until the holder of these acts is ruled. */
  @ApiProperty({ enum: ['SANDBOX'] })
  @IsIn(['SANDBOX'])
  environment!: string;

  @ApiProperty({ example: 'KE' })
  @Matches(/^[A-Z]{2}$/)
  country!: string;

  @ApiPropertyOptional({ example: 'KES' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiProperty({ description: 'SHA-256 of the approval evidence' })
  @Matches(/^[0-9a-f]{64}$/)
  evidence_digest!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  valid_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  valid_to!: string;
}

export class OperationDecisionRevocationDto {
  @ApiProperty({ maxLength: 500, description: 'Kept with the decision' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class OperationDecisionListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
