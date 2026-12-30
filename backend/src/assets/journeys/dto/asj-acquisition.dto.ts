import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsISO4217CurrencyCode,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import {
  AssetJourneyIntentDto,
  MONEY_PATTERN,
  QUANTITY_PATTERN,
} from './asj-common.dto';

/** FR-001: exact purchase commitment for one requisition line. No payment fields. */
export class AssetJourneyCommitmentDto extends AssetJourneyIntentDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Length(1, 100)
  lineRef!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'Original purchase order reference',
  })
  @IsString()
  @Length(1, 100)
  orderRef!: string;

  @ApiProperty({ example: '12', description: 'Exact decimal quantity' })
  @Matches(QUANTITY_PATTERN)
  quantity!: string;

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @Length(1, 20)
  unit!: string;

  @ApiProperty({ example: '1500.00', description: 'Exact decimal amount' })
  @Matches(MONEY_PATTERN)
  amount!: string;

  @ApiProperty({ example: 'KES', description: 'ISO-4217 currency' })
  @IsISO4217CurrencyCode()
  currency!: string;
}

/** FR-002: inspected receipt of one delivery against one commitment line. */
export class AssetJourneyReceiptDto extends AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  commitmentId!: string;

  @ApiProperty({ maxLength: 100, description: 'Delivery note reference' })
  @IsString()
  @Length(1, 100)
  deliveryRef!: string;

  @ApiProperty({ example: '10' })
  @Matches(QUANTITY_PATTERN)
  deliveredQuantity!: string;

  @ApiPropertyOptional({ example: '2' })
  @IsOptional()
  @Matches(QUANTITY_PATTERN)
  refusedQuantity?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  refusalReason?: string;

  @ApiProperty({ maxLength: 20 })
  @IsString()
  @Length(1, 20)
  unit!: string;

  @ApiPropertyOptional({ enum: ['REFUSE', 'ACCEPT_EXCESS'], default: 'REFUSE' })
  @IsOptional()
  @IsIn(['REFUSE', 'ACCEPT_EXCESS'])
  excessPolicy?: 'REFUSE' | 'ACCEPT_EXCESS';

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  excessReason?: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  receivedAt!: string;
}
