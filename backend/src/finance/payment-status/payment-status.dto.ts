import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class PaymentStatusParamDto {
  @ApiProperty({ maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reference!: string;
}

export class PaymentInitiationQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PaymentStatusView {
  @ApiProperty({ description: 'The identity initiation returned' })
  reference!: string;

  @ApiProperty({ format: 'uuid' })
  payment_id!: string;

  @ApiProperty()
  method!: string;

  @ApiProperty({ description: 'The stored status; never asked of a provider' })
  status!: string;

  @ApiProperty()
  receipt_number!: string;

  @ApiProperty({ format: 'date-time' })
  initiated_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

export class PaymentInitiationPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [PaymentStatusView], maxItems: 100 })
  items!: PaymentStatusView[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
