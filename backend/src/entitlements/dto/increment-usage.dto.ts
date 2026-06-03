import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class IncrementUsageDto {
  @ApiProperty({ description: 'Usage counter key to increment' })
  @IsString()
  counterKey!: string;

  @ApiPropertyOptional({
    description: 'Amount to increment by (defaults to 1)',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  incrementBy?: number;
}
