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
  // FR-010 (BP-BLUEPRINT-0754-001): the movement's stable operation identity.
  // Replays of one intent return the committed movement; it is never inferred
  // from the free-text reference.
  @ApiProperty({
    description: 'Client operation id (one movement per intent)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Store item ID', format: 'uuid' })
  @IsUUID()
  item_id!: string;

  @ApiProperty({
    description: 'Transaction type',
    enum: ['stock_in', 'stock_out'],
  })
  @IsIn(['stock_in', 'stock_out'])
  type!: 'stock_in' | 'stock_out';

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
