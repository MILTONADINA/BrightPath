import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

/**
 * Body for PUT /analytics/validation-rules. Mirrors the portal ValidationRules
 * shape (apps/portal .../analytics/core.ts). Each block is validated as an
 * object and unknown top-level keys are rejected by the global ValidationPipe
 * (whitelist + forbidNonWhitelisted); the tenant is resolved server-side from
 * the JWT and the object is persisted as JSON in system_settings.
 */
export class UpdateValidationRulesDto {
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  student_id_format?: Record<string, unknown>;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  employee_number_format?: Record<string, unknown>;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  admission_number_format?: Record<string, unknown>;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  password_rules?: Record<string, unknown>;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  phone_format?: Record<string, unknown>;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  email_domain_validation?: Record<string, unknown>;
}
