import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

/** Query for the most-recent currency rate on/before `date`. */
export class CurrencyRateQueryDto {
  @ApiProperty({ description: 'Base / from currency (ISO code)' })
  @IsString()
  @Length(3, 3)
  from!: string;

  @ApiProperty({ description: 'Quote / to currency (ISO code)' })
  @IsString()
  @Length(3, 3)
  to!: string;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD effective date upper bound' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}
