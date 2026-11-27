import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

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

  @ApiProperty({
    description: 'Exact decimal monthly price',
    maximum: 10_000_000,
    example: '250.00',
    type: String,
  })
  @IsExactMoney({ min: '0', max: '10000000' })
  price!: string;
}
