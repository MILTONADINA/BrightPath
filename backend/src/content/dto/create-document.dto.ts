import { IsOptional, IsString, IsUUID, IsIn, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DOCUMENT_ACCESS_LEVELS } from '../documents-access';

/**
 * CreateDocumentDto — POST /documents (JSON).
 *
 * INV-STORAGE-006: the bytes go through the canonical upload lifecycle first
 * (POST /files/upload-url → PUT → POST /files/confirm, category `document`);
 * this body names the caller's own usable upload by opaque `file_id`. A
 * storage path or URL is never accepted. `is_public` stays a 'true'/'false'
 * string and `tags` a JSON string for wire compatibility. `folder`, `tags`
 * and `organization_id` have no backing column and are accepted for
 * contract parity but not persisted.
 */
export class CreateDocumentDto {
  @ApiProperty({
    format: 'uuid',
    description:
      "Opaque id of the caller's own confirmed `document` upload. It must be " +
      'usable; FILE.NOT_READY (409) is retryable, FILE.REJECTED (422) final.',
  })
  @IsUUID('4')
  file_id!: string;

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
