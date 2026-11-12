import { IsString, IsObject, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TestConnectionDto {
  @ApiProperty({ description: 'Integration provider to test', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  provider!: string;

  @ApiPropertyOptional({
    description: 'Optional credentials to test against (if not yet saved)',
  })
  @IsOptional()
  @IsObject()
  credentials?: Record<string, unknown>;
}
