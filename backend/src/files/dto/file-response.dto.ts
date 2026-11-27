import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from './upload-url.dto';

/**
 * Response DTO representing a file record stored in the database.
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
    description: 'Storage path within Supabase Storage',
    example: 'tenant-123/avatar/2026/abc-def.jpg',
  })
  path!: string;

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

  @ApiPropertyOptional({
    description:
      'Short-lived signed download URL (≈1h TTL), generated per-request only ' +
      'after the tenant/ownership guard passes. Present on the guarded read ' +
      '(GET /files/:id); absent on confirm. Clients must re-fetch when it expires.',
    example:
      'https://xyz.supabase.co/storage/v1/object/sign/uploads/...?token=...',
  })
  signedUrl?: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Feature 73 FR-010: explicit residual lifetime (seconds) of the issued ' +
      'signedUrl. An issued read capability cannot be recalled; it stays ' +
      'valid for at most this long after issue. Null when no URL was issued.',
    example: 3600,
  })
  residualLifetimeSeconds?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Feature 73 FR-010: ISO 8601 instant at which the issued signedUrl ' +
      'expires. Null when no URL was issued.',
    example: '2026-03-23T11:30:00.000Z',
  })
  expiresAt?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    enum: ['RESERVED', 'QUARANTINED', 'USABLE', 'REJECTED'],
    description:
      'Feature 73 FR-008: quarantine-first lifecycle state. A confirmation ' +
      'returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.',
    example: 'QUARANTINED',
  })
  lifecycleState?: 'RESERVED' | 'QUARANTINED' | 'USABLE' | 'REJECTED' | null;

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
