import { IsString, IsObject, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TestConnectionDto {
  @ApiProperty({ description: 'Integration provider to test' })
  @IsString()
  provider!: string;

  @ApiPropertyOptional({
    description: 'Optional credentials to test against (if not yet saved)',
  })
  @IsOptional()
  @IsObject()
  credentials?: Record<string, unknown>;
}
