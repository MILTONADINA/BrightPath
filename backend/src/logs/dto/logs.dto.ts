import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsObject,
  IsIn,
  MaxLength,
} from 'class-validator';

export class LogErrorDto {
  @ApiProperty({ description: 'Error message' })
  @IsString()
  @MaxLength(2000)
  message!: string;

  @ApiPropertyOptional({ description: 'Stack trace' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  stack?: string;

  @ApiPropertyOptional({
    description: 'Severity level',
    enum: ['error', 'warning', 'critical'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['error', 'warning', 'critical'])
  severity?: string;

  @ApiPropertyOptional({ description: 'Additional context' })
  @IsOptional()
  @IsObject()
  context?: Record<string, unknown>;
}

export class LogDebugDto {
  @ApiProperty({ description: 'Debug message' })
  @IsString()
  @MaxLength(2000)
  message!: string;

  @ApiPropertyOptional({
    description: 'Log level',
    enum: ['debug', 'info', 'warn'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['debug', 'info', 'warn'])
  level?: string;

  @ApiPropertyOptional({ description: 'Additional context' })
  @IsOptional()
  @IsObject()
  context?: Record<string, unknown>;
}
