import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsObject,
  IsIn,
  MaxLength,
} from 'class-validator';

/**
 * Client error report. Accepts the shape the portal's logger / error-reporter
 * actually posts ({ error_type, stack_trace, metadata, … }) plus the legacy
 * ({ stack, context }) names. `tenant_id` / `user_id` are whitelisted but
 * ignored — the server derives both from the JWT, never the body.
 */
export class LogErrorDto {
  @ApiProperty({ description: 'Error message' })
  @IsString()
  @MaxLength(4000)
  message!: string;

  @ApiPropertyOptional({
    description: 'Error type / name (stored as error_code)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  error_type?: string;

  @ApiPropertyOptional({ description: 'Stack trace' })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  stack_trace?: string;

  @ApiPropertyOptional({ description: 'Stack trace (legacy field name)' })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  stack?: string;

  @ApiPropertyOptional({
    description: 'Severity (free-form; defaults to error)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  severity?: string;

  @ApiPropertyOptional({
    description: 'Structured metadata (severity, url, tags, …)',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Additional context (legacy field name)',
  })
  @IsOptional()
  @IsObject()
  context?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Ignored — tenant is derived from the JWT.',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tenant_id?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Ignored — user is derived from the JWT.',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  user_id?: string | null;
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
