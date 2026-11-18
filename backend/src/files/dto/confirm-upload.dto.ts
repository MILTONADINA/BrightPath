import {
  IsString,
  IsEnum,
  IsOptional,
  IsUUID,
  IsInt,
  Min,
  Max,
  MaxLength,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from './upload-url.dto';

/**
 * DTO for confirming a completed file upload.
 * After the client has uploaded the file to the presigned URL,
 * it calls this endpoint to register metadata in the database.
 */
export class ConfirmUploadDto {
  @ApiProperty({
    description:
      'Feature 26 FR-012: id of the server-issued upload reservation (the ' +
      '`intentId` returned by POST /files/upload-url). The server resolves the ' +
      'object path from this tenant- and school-scoped reservation.',
    format: 'uuid',
    example: 'b7c1e9a2-3f4d-4e5f-8a6b-7c8d9e0f1a2b',
  })
  @IsUUID('4')
  intentId!: string;

  @ApiPropertyOptional({
    description:
      'Deprecated (FR-012). Do not send: the server selects the object path ' +
      'from the reservation. When present it must equal the reserved path ' +
      'exactly or the confirmation is refused (STORAGE.TRANSFER.CLIENT_PATH_REFUSED).',
    example: 'tenant-123/avatar/2026/abc-def.jpg',
    maxLength: 512,
    deprecated: true,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  // SEC (R74): allow-list a safe storage-key shape (no leading slash/backslash)
  // AND forbid any `..` segment so `tenantA/../tenantB/x` is rejected at the
  // edge. Backend FilesStorageService re-checks (defense in depth).
  @Matches(/^[A-Za-z0-9_][A-Za-z0-9_\-./]*$/, { message: 'invalid path' })
  @Matches(/^(?!.*\.\.).*$/, { message: 'path traversal not allowed' })
  path?: string;

  @ApiProperty({
    description: 'File category (must match the original upload request)',
    enum: FileCategory,
    example: FileCategory.AVATAR,
  })
  @IsEnum(FileCategory)
  category!: FileCategory;

  @ApiPropertyOptional({
    description:
      'Entity type this file is associated with (e.g. student, assignment, course)',
    example: 'student',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  entityType?: string;

  @ApiPropertyOptional({
    description: 'UUID of the entity this file is associated with',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID('4')
  entityId?: string;

  @ApiPropertyOptional({
    description: 'Original file name (as uploaded by the client)',
    example: 'transcript.pdf',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;

  @ApiPropertyOptional({
    description: 'MIME type of the uploaded file',
    example: 'application/pdf',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  mimeType?: string;

  @ApiPropertyOptional({
    description: 'Size of the uploaded file in bytes',
    example: 102400,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  sizeBytes?: number;
}
