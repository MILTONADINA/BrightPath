import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
import {
  AssetJourneyIntentDto,
  MONEY_PATTERN,
  QUANTITY_PATTERN,
} from './asj-common.dto';

/** FR-005: fault report with risk triage; the asset goes out of service. */
export class AssetJourneyFaultDto extends AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assetId!: string;

  @ApiProperty({ enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] })
  @IsIn(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  risk!: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  description!: string;
}

export class AssetJourneyWorkOrderPartDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  name!: string;

  @ApiProperty({ example: '1' })
  @Matches(QUANTITY_PATTERN)
  quantity!: string;

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @Length(1, 20)
  unit!: string;
}

/** FR-005: work order with parts, cost (amount + currency) and evidence. */
export class AssetJourneyWorkOrderDto extends AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  faultId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  performerId!: string;

  @ApiProperty({ type: [AssetJourneyWorkOrderPartDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AssetJourneyWorkOrderPartDto)
  parts!: AssetJourneyWorkOrderPartDto[];

  @ApiProperty({ example: '250.00' })
  @Matches(MONEY_PATTERN)
  costAmount!: string;

  @ApiProperty({ example: 'KES' })
  @IsISO4217CurrencyCode()
  costCurrency!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Typed evidence reference (OWNER-FILE-001)',
  })
  @IsString()
  @Length(1, 200)
  evidenceRef!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  resolution?: string;
}

/** FR-006: independent acceptance by an inspector who is not the performer. */
export class AssetJourneyAcceptanceDto extends AssetJourneyIntentDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  safetyInspectionRef!: string;

  @ApiProperty({ enum: ['PASSED', 'FAILED'] })
  @IsIn(['PASSED', 'FAILED'])
  inspectionOutcome!: 'PASSED' | 'FAILED';

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @Length(1, 50)
  condition!: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseCustodyVersion!: number;
}
