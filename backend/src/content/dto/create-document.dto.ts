import { IsOptional, IsString, IsUUID, IsIn, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DOCUMENT_ACCESS_LEVELS } from '../documents-access';

/**
 * CreateDocumentDto — POST /documents (multipart/form-data) text fields.
 *
 * The binary is handled by FileInterceptor('file'); these are the accompanying
 * form fields. Multipart values arrive as strings, so `is_public` (a string
 * 'true'/'false') and `tags` (a JSON string) are parsed in the service.
 * `folder`, `tags` and `organization_id` have no backing column and are
 * accepted for contract parity but not persisted.
 */
export class CreateDocumentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @MaxLength(50)
  document_type!: string;

  @ApiPropertyOptional({
    description: 'Accepted for parity; not persisted (no column).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  folder?: string;

  @ApiPropertyOptional({
    description: 'JSON string array; accepted for parity, not persisted.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  tags?: string;

  @ApiPropertyOptional({ description: "'true' | 'false'" })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  is_public?: string;

  @ApiPropertyOptional({ enum: DOCUMENT_ACCESS_LEVELS })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  // R72: reject an arbitrary access_level at the boundary — the read guard fails
  // closed on unknowns, but an unvalidated tier is a fail-open authz contract.
  @IsIn(DOCUMENT_ACCESS_LEVELS)
  access_level?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  related_entity_type?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  related_entity_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Accepted for parity; not persisted (no column).',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}
