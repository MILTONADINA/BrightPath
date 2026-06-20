import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

/** Body for POST /communication/delivery/track (Partial<DeliveryStatus>). */
export class TrackDeliveryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  messageId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  channel?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  status?: string;
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  deliveredAt?: string;
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  readAt?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  errorMessage?: string;
}

/** Body for PATCH /communication/broadcasts/:id (delivery counters). */
export class UpdateBroadcastDto {
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) sentCount?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) deliveredCount?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) failedCount?: number;
}
