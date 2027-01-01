import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import { SUPPORTED_ISO_4217_CURRENCIES } from '../common/iso-currency';

class EvidenceDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!: string;
}

const currencyActions = ['PROPOSE', 'PUBLISH'] as const;
export class CurrencyChangeDto extends EvidenceDto {
  @ApiProperty({ enum: currencyActions })
  @IsIn(currencyActions)
  action!: (typeof currencyActions)[number];
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(SUPPORTED_ISO_4217_CURRENCIES)
  currency?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  proposal_id?: string;
}
export class CurrencyResultDto {
  @ApiProperty() id!: string;
}

const supplierActions = ['CREATE', 'CORRECT', 'APPROVE', 'END'] as const;
export class SupplierChangeDto extends EvidenceDto {
  @ApiProperty({ enum: supplierActions })
  @IsIn(supplierActions)
  action!: (typeof supplierActions)[number];
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supplier_id?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483646)
  revision?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  name?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tax_id?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  payment_terms?: string;
}
export class SupplierResultDto {
  @ApiProperty() id!: string;
  @ApiProperty() revision!: number;
}
export class SupplierRowDto extends SupplierResultDto {
  @ApiProperty() name!: string;
  @ApiProperty() tax_id!: string;
  @ApiProperty() payment_terms!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() status!: string;
  @ApiProperty() canApprove!: boolean;
  @ApiPropertyOptional() current_name?: string;
}
export class SupplierPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty() preparer!: boolean;
  @ApiProperty({ type: [SupplierRowDto] }) suppliers!: SupplierRowDto[];
}
