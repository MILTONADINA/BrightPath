import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RestrictedFundAllocationView } from './restricted-fund-allocation-response.dto';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LEDGER_CURRENCIES } from '../../finance-adjustments/finance-adjustments-money.helper';

export class RestrictedFundSchoolDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class RestrictedFundVersionDto extends RestrictedFundSchoolDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class RestrictedFundUpdateDto extends RestrictedFundVersionDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  purpose_ref!: string;

  @ApiProperty({ description: 'ISO 4217 code' })
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;
}

export class RestrictedFundDraftDto extends RestrictedFundSchoolDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ description: 'Replay key for this draft' })
  @Matches(/^[A-Za-z0-9._:-]{8,128}$/)
  intent_id!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  purpose_ref!: string;

  @ApiProperty({ description: 'ISO 4217 code; fixed once approved' })
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;
}

export class RestrictedFundListQueryDto extends RestrictedFundSchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class RestrictedFundReadQueryDto extends RestrictedFundListQueryDto {
  @ApiPropertyOptional({ enum: ['allocations'] })
  @IsOptional()
  @IsIn(['allocations'])
  history?: 'allocations';
}

export class RestrictedFundHistoryPage {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RestrictedFundAllocationView] })
  data!: RestrictedFundAllocationView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class RestrictedFundView {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() purpose_ref!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() status!: string;
  @ApiProperty() version!: number;
  @ApiProperty() created_by!: string;
  @ApiProperty({ type: String, nullable: true }) approved_by!: string | null;
  @ApiProperty({ type: String, nullable: true }) approved_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) closed_at!: string | null;
}

export class RestrictedFundDetailView extends RestrictedFundView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiPropertyOptional({ type: RestrictedFundHistoryPage })
  allocations?: RestrictedFundHistoryPage;
}

export class RestrictedFundPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RestrictedFundView] }) data!: RestrictedFundView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
