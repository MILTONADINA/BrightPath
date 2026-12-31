import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';
import { SUPPORTED_ISO_4217_CURRENCIES } from '../common/iso-currency';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class KeysetDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(LIST_CURSOR_PATTERN)
  cursor?: string;
}

export class PurchasePageQueryDto extends KeysetDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(LIST_CURSOR_PATTERN)
  supplierCursor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(LIST_CURSOR_PATTERN)
  policyCursor?: string;
}

export class PurchaseLineDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  supplier_id!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(160)
  @Matches(/\S/)
  description!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 9999 })
  @IsInt()
  @Min(1)
  @Max(9999)
  quantity!: number;

  @ApiProperty({ type: String, example: '10.50' })
  @IsString()
  @Matches(/^(?!0(?:\.0+)?$)(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/)
  amount!: string;
}

export class PurchaseSubmitDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty()
  @IsString()
  @IsIn(SUPPORTED_ISO_4217_CURRENCIES)
  currency!: string;

  @ApiProperty({ type: [PurchaseLineDto], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines!: PurchaseLineDto[];
}

export const ACTIONS = [
  'APPROVE',
  'REJECT',
  'WITHDRAW',
  'ISSUE',
  'RECEIVE',
  'CANCEL_REQUEST',
  'CANCEL',
] as const;
export type PurchaseAction = (typeof ACTIONS)[number];

export class PurchaseDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  request_id!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 50 })
  @IsInt()
  @Min(1)
  @Max(50)
  reviewed_lines!: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  order_id?: string;

  @ApiProperty({ enum: ACTIONS })
  @IsIn(ACTIONS)
  action!: PurchaseAction;

  @ApiProperty()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class PurchaseResultDto {
  @ApiProperty({ format: 'uuid' }) request_id!: string;
}

export class PurchaseSupplierDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class PurchaseLineViewDto extends PurchaseLineDto {
  @ApiProperty() supplier_name!: string;
}

export class IssuedPurchaseDto {
  @ApiProperty({ format: 'uuid' }) order_id!: string;
  @ApiProperty() number!: number;
  @ApiProperty() currency!: string;
  @ApiProperty({ type: String }) total!: string;
  @ApiProperty({ type: [PurchaseLineViewDto] }) lines!: PurchaseLineViewDto[];
}

export class PurchaseDecisionResultDto extends PurchaseResultDto {
  @ApiPropertyOptional({ type: IssuedPurchaseDto }) order?: IssuedPurchaseDto;
}

export class PurchaseViewDto extends PurchaseResultDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 50 })
  reviewed_lines!: number;
  @ApiProperty({ type: [PurchaseLineViewDto] }) lines!: PurchaseLineViewDto[];
  @ApiProperty() currency!: string;
  @ApiProperty({ type: String }) total!: string;
  @ApiProperty() status!: string;
  @ApiProperty() canApprove!: boolean;
  @ApiProperty() canReceive!: boolean;
  @ApiPropertyOptional() order_id?: string;
  @ApiPropertyOptional() number?: number;
  @ApiPropertyOptional() reason?: string;
  @ApiProperty({ enum: ACTIONS, isArray: true }) actions!: PurchaseAction[];
}

export class PurchasePolicyDto {
  @ApiProperty() id!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() canPublish!: boolean;
}

export class PurchaseBoardDto {
  @ApiProperty({ type: [PurchaseSupplierDto] })
  suppliers!: PurchaseSupplierDto[];
  @ApiProperty({ type: [String] }) currencies!: string[];
  @ApiProperty({ type: [PurchaseViewDto] }) requests!: PurchaseViewDto[];
  @ApiProperty() preparer!: boolean;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierCursor!: string | null;
  @ApiProperty({ type: String, nullable: true }) policyCursor!: string | null;
  @ApiProperty({ type: [PurchasePolicyDto] }) proposals!: PurchasePolicyDto[];
  @ApiProperty({ type: [String] }) currencyOptions!: readonly string[];
}
