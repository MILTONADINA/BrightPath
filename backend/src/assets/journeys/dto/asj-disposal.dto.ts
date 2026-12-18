import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsISO4217CurrencyCode,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AssetJourneyIntentDto, MONEY_PATTERN } from './asj-common.dto';

const METHODS = ['TRANSFER', 'SALE', 'DONATION', 'DESTRUCTION'] as const;
type Method = (typeof METHODS)[number];

export class AssetJourneyDisposalReviewDto {
  @ApiProperty() @IsBoolean() valuation!: boolean;
  @ApiProperty() @IsBoolean() data!: boolean;
  @ApiProperty() @IsBoolean() safety!: boolean;
}

/** FR-007: disposal candidate with its valuation/data/safety review. */
export class AssetJourneyDisposalRequestDto extends AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assetId!: string;

  @ApiProperty({ enum: METHODS })
  @IsIn(METHODS)
  method!: Method;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;

  @ApiProperty({ type: AssetJourneyDisposalReviewDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => AssetJourneyDisposalReviewDto)
  review!: AssetJourneyDisposalReviewDto;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseCustodyVersion!: number;
}

/** FR-007: separation-of-duties decision; a refusal keeps history. */
export class AssetJourneyDisposalApprovalDto extends AssetJourneyIntentDto {
  @ApiProperty({ enum: ['APPROVE', 'REFUSE'] })
  @IsIn(['APPROVE', 'REFUSE'])
  decision!: 'APPROVE' | 'REFUSE';
}

/** FR-007: method evidence and accounting reconciliation reference. */
export class AssetJourneyDisposalEvidenceDto extends AssetJourneyIntentDto {
  @ApiProperty({ enum: METHODS })
  @IsIn(METHODS)
  evidenceKind!: Method;

  @ApiProperty({
    maxLength: 200,
    description: 'Typed evidence reference (OWNER-FILE-001)',
  })
  @IsString()
  @Length(1, 200)
  evidenceRef!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  accountingRef!: string;

  @ApiPropertyOptional({ example: '100.00' })
  @IsOptional()
  @Matches(MONEY_PATTERN)
  proceedsAmount?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @IsOptional()
  @IsISO4217CurrencyCode()
  proceedsCurrency?: string;
}

/** FR-008: reversal when current verified custody is recoverable. */
export class AssetJourneyDisposalReversalDto extends AssetJourneyIntentDto {
  @ApiProperty()
  @IsBoolean()
  custodyRecoverable!: boolean;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  custodyVerificationRef?: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  accountingRef!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;
}

/** FR-008: forward correction of classification or value. */
export class AssetJourneyDisposalCorrectionDto extends AssetJourneyIntentDto {
  @ApiPropertyOptional({ enum: METHODS })
  @IsOptional()
  @IsIn(METHODS)
  classification?: Method;

  @ApiPropertyOptional({ example: '50.00' })
  @IsOptional()
  @Matches(MONEY_PATTERN)
  valueAmount?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @IsOptional()
  @IsISO4217CurrencyCode()
  valueCurrency?: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  accountingRef!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  reason!: string;
}
