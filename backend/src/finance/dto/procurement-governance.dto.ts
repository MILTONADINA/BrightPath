import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  PROCUREMENT_EVENTS,
  PROCUREMENT_KINDS,
  type ProcurementEvent,
  type ProcurementKind,
} from '../procurement-governance-contract.helper';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Feature 19 FR-031: the closed supplier fields. */
export class GovernedSupplierContentDto {
  @ApiProperty({ maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contact_person?: string;

  @ApiPropertyOptional({ format: 'email' })
  @IsOptional()
  @IsEmail()
  contact_email?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @Matches(/^[+0-9() .-]{3,50}$/)
  contact_phone?: string;

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @Matches(/^[A-Za-z0-9 ./-]{1,40}$/)
  tax_id?: string;
}

export class GovernedOrderLineDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  description!: string;

  @ApiProperty({ description: 'Whole number as text' })
  @Matches(/^[1-9]\d{0,8}$/)
  quantity!: string;

  @ApiProperty({ description: 'Exact decimal text, at most two decimals' })
  @Matches(/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/)
  unit_price!: string;
}

export class GovernedOrderContentDto {
  @ApiProperty({ maxLength: 100 })
  @Matches(/^[A-Za-z0-9._/-]{1,100}$/)
  po_number!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  supplier_id!: string;

  @ApiProperty({ format: 'date' })
  @Matches(DAY)
  order_date!: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(DAY)
  expected_delivery?: string;

  @ApiProperty({ type: [GovernedOrderLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => GovernedOrderLineDto)
  lines!: GovernedOrderLineDto[];
}

export class GovernedProcurementDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: PROCUREMENT_KINDS })
  @IsIn(PROCUREMENT_KINDS)
  kind!: ProcurementKind;

  @ApiProperty({ enum: PROCUREMENT_EVENTS })
  @IsIn(PROCUREMENT_EVENTS)
  event_kind!: ProcurementEvent;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  record_id?: string;

  @ApiPropertyOptional({ description: 'ISO 4217, purchase orders only' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiPropertyOptional({ type: GovernedSupplierContentDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GovernedSupplierContentDto)
  supplier?: GovernedSupplierContentDto;

  @ApiPropertyOptional({ type: GovernedOrderContentDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GovernedOrderContentDto)
  order?: GovernedOrderContentDto;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class GovernedProcurementPublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  expected_previous_id!: string | null;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
