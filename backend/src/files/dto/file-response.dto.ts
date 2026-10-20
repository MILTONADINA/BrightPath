import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from './upload-url.dto';
import { FileIngestState } from '../file-ingest-state';

/**
 * Response DTO representing a file record stored in the database.
 *
 * INV-STORAGE-005: the provider object path is server-internal and is never
 * part of a client response; clients hold the opaque `id`.
 */
export class FileResponseDto {
  @ApiProperty({
    description: 'Unique file record ID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  id!: string;

  @ApiProperty({
    description: 'Tenant that owns this file',
    example: 'tenant-abc-123',
  })
  tenantId!: string;

  @ApiProperty({
    description: 'Original filename as provided by the uploader',
    example: 'profile-photo.jpg',
  })
  filename!: string;

  @ApiProperty({
    description: 'MIME type of the file',
    example: 'image/jpeg',
  })
  mimeType!: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 204800,
  })
  fileSize!: number;

  @ApiProperty({
    description: 'Upload category',
    enum: FileCategory,
    example: FileCategory.AVATAR,
  })
  category!: FileCategory;

  @ApiProperty({
    description:
      'Storage URL for the file. Empty for new uploads — the private bucket ' +
      'is not world-readable; use signedUrl from GET /files/:id to download.',
    example: '',
  })
  url!: string;

  @ApiProperty({
    description:
      'Ingest lifecycle state. Confirmation always returns quarantined; only ' +
      'an inspection of the exact stored object promotes to usable. A file ' +
      'is readable and attachable only when usable; rejected is final.',
    enum: FileIngestState,
    example: FileIngestState.QUARANTINED,
  })
  ingestState!: FileIngestState;

  @ApiPropertyOptional({
    description:
      'Short-lived signed download URL (≈1h TTL), generated per-request only ' +
      'after the relationship guard passes AND ingestState is usable. Present ' +
      'on the guarded read (GET /files/:id); absent on confirm. Clients must ' +
      're-fetch when it expires.',
    example:
      'https://xyz.supabase.co/storage/v1/object/sign/uploads/...?token=...',
  })
  signedUrl?: string;

  @ApiPropertyOptional({
    description: 'Entity type this file is associated with',
    example: 'student',
  })
  entityType?: string;

  @ApiPropertyOptional({
    description: 'UUID of the associated entity',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  entityId?: string;

  @ApiProperty({
    description: 'User who uploaded the file',
    example: 'user-uuid-123',
    nullable: true,
    type: String,
  })
  uploadedBy!: string | null;

  @ApiProperty({
    description: 'ISO 8601 timestamp of when the file was created',
    example: '2026-03-23T10:30:00.000Z',
  })
  createdAt!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'ISO 8601 timestamp of soft-deletion (null if not deleted)',
    example: null,
  })
  deletedAt?: string | null;
}
