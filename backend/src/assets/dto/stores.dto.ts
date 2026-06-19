import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

export class CreateStoreTransactionDto {
  @ApiProperty({ description: 'Store item ID', format: 'uuid' })
  @IsUUID()
  item_id!: string;

  @ApiProperty({
    description: 'Transaction type',
    enum: ['stock_in', 'stock_out', 'adjustment'],
  })
  @IsIn(['stock_in', 'stock_out', 'adjustment'])
  type!: 'stock_in' | 'stock_out' | 'adjustment';

  @ApiProperty({ description: 'Quantity moved', example: 10 })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  quantity!: number;

  @ApiPropertyOptional({ description: 'Reason', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;

  @ApiPropertyOptional({ description: 'Reference', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reference?: string;
}

export class UpdateStoreItemDto {
  @ApiProperty({ description: 'New on-hand quantity', example: 25 })
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  current_quantity!: number;
}

export class ProcessRequisitionDto {
  @ApiProperty({
    description: 'New requisition status',
    enum: ['approved', 'rejected', 'fulfilled'],
  })
  @IsIn(['approved', 'rejected', 'fulfilled'])
  status!: 'approved' | 'rejected' | 'fulfilled';
}
