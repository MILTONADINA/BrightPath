import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsExactMoney } from '../common/exact-money.decorator';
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

export class PurchasePageQueryDto {
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  page = 0;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  supplierPage = 0;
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
  @IsExactMoney({ min: '0.01', max: '9999999999.99' })
  amount!: string;
}

export class PurchaseSubmitDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({ type: [PurchaseLineDto], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines!: PurchaseLineDto[];
}

export class PurchaseDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  request_id!: string;

  @ApiProperty({ enum: ['APPROVE', 'RECEIVE'] })
  @IsIn(['APPROVE', 'RECEIVE'])
  action!: 'APPROVE' | 'RECEIVE';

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

export class PurchaseViewDto extends PurchaseResultDto {
  @ApiProperty({ type: [PurchaseLineViewDto] }) lines!: PurchaseLineViewDto[];
  @ApiProperty() currency!: string;
  @ApiProperty({ type: String }) total!: string;
  @ApiProperty() status!: string;
  @ApiProperty() canApprove!: boolean;
  @ApiProperty() canReceive!: boolean;
}

export class PurchaseBoardDto {
  @ApiProperty({ type: [PurchaseSupplierDto] })
  suppliers!: PurchaseSupplierDto[];
  @ApiProperty({ type: [String] }) currencies!: string[];
  @ApiProperty({ type: [PurchaseViewDto] }) requests!: PurchaseViewDto[];
  @ApiProperty() preparer!: boolean;
  @ApiProperty() moreRequests!: boolean;
  @ApiProperty() moreSuppliers!: boolean;
}
