import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsObject,
} from 'class-validator';

/**
 * Body accepted by POST /audit-logs.
 *
 * NOTE: tenant_id and user_id are intentionally NOT trusted from the body — the
 * controller derives them from the authenticated caller's JWT to prevent forged
 * cross-tenant audit entries. Any tenant_id/user_id sent in the body is ignored
 * (the legacy portal still sends them for backwards compatibility).
 */
export class CreateAuditLogDto {
  @ApiProperty({
    description: 'Action performed (free-form, e.g. "void_invoice").',
  })
  @IsString()
  @MaxLength(255)
  action!: string;

  @ApiPropertyOptional({
    description: 'Type of entity the action targeted (e.g. "invoice").',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  entity_type?: string;

  @ApiPropertyOptional({
    description: 'UUID of the affected entity, when applicable.',
  })
  @IsOptional()
  @IsUUID('4')
  entity_id?: string;

  @ApiPropertyOptional({
    description: 'Arbitrary structured context recorded with the audit entry.',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
