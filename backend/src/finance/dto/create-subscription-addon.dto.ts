import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

/**
 * Body for POST /finance/subscription-addons. Mirrors the GET shape the portal
 * catalog reads (name / description / addon_type / price). The NOT-NULL `code`
 * column is derived from the name server-side. Extra keys 400 under the global
 * forbidNonWhitelisted ValidationPipe.
 */
export class CreateSubscriptionAddonDto {
  @ApiProperty({ description: 'Add-on name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Add-on description' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Unit/type label', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  addon_type?: string;

  @ApiProperty({ description: 'Monthly price', maximum: 10_000_000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  price!: number;
}
