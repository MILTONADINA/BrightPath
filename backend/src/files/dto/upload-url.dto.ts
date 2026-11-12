import {
  IsOptional,
  IsUUID,
  IsString,
  IsEnum,
  IsInt,
  Min,
  Max,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * File upload categories with associated validation rules.
 */
export enum FileCategory {
  AVATAR = 'avatar',
  DOCUMENT = 'document',
  ASSIGNMENT = 'assignment',
  CHAT_ATTACHMENT = 'chat_attachment',
}

/**
 * Maximum file sizes per category (in bytes).
 */
export const FILE_SIZE_LIMITS: Record<FileCategory, number> = {
  [FileCategory.AVATAR]: 5 * 1024 * 1024, // 5 MB
  [FileCategory.DOCUMENT]: 25 * 1024 * 1024, // 25 MB
  [FileCategory.ASSIGNMENT]: 50 * 1024 * 1024, // 50 MB
  [FileCategory.CHAT_ATTACHMENT]: 10 * 1024 * 1024, // 10 MB
};

/**
 * MIME types that are NEVER allowed for ANY category, even if a wildcard
 * pattern (e.g. "image/*") would otherwise match them. These are
 * browser-renderable, script-bearing formats: an SVG/XHTML/HTML document is
 * XML/markup that can carry <script>/onload and execute JS when a browser opens
 * it inline → stored XSS. Checked FIRST in isMimeTypeAllowed so no allow-list
 * entry can re-open them. (SEC: HIGH stored-XSS.)
 */
export const DENIED_MIME_TYPES: readonly string[] = [
  'image/svg+xml',
  'image/svg',
  'text/html',
  'application/xhtml+xml',
];

/**
 * Allowed MIME types per category.
 * Patterns ending with /* are prefix-matched at validation time. Wildcards are
 * intentionally avoided for user-uploaded-attachment categories (assignment,
 * document, chat) so that script-bearing image/* types (e.g. image/svg+xml)
 * cannot slip through; raster types are enumerated concretely instead.
 */
export const ALLOWED_MIME_TYPES: Record<FileCategory, string[]> = {
  [FileCategory.AVATAR]: ['image/jpeg', 'image/png', 'image/webp'],
  [FileCategory.DOCUMENT]: ['application/pdf', 'image/jpeg', 'image/png'],
  [FileCategory.ASSIGNMENT]: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  [FileCategory.CHAT_ATTACHMENT]: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ],
};

/**
 * Check whether a MIME type is allowed for a given category.
 * Supports wildcard patterns like "image/*", but DENIED_MIME_TYPES are rejected
 * FIRST so a wildcard can never re-admit a script-bearing format (stored XSS).
 */
export function isMimeTypeAllowed(
  mimeType: string,
  category: FileCategory,
): boolean {
  if (DENIED_MIME_TYPES.includes(mimeType)) return false;
  const allowed = ALLOWED_MIME_TYPES[category];
  return allowed.some((pattern) => {
    if (pattern.endsWith('/*')) {
      const prefix = pattern.replace('/*', '/');
      return mimeType.startsWith(prefix);
    }
    return mimeType === pattern;
  });
}

/**
 * DTO for requesting a presigned upload URL.
 */
export class RequestUploadUrlDto {
  @ApiProperty({
    description: 'Original filename including extension',
    example: 'profile-photo.jpg',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  @Matches(/^[a-zA-Z0-9_\-.\s]+$/, {
    message:
      'Filename must contain only alphanumeric characters, spaces, hyphens, underscores, and dots',
  })
  filename!: string;

  @ApiProperty({
    description: 'MIME type of the file',
    example: 'image/jpeg',
    maxLength: 127,
  })
  @IsString()
  @MaxLength(127)
  @Matches(/^[a-z]+\/[a-z0-9\-+.]+$/, {
    message: 'Invalid MIME type format',
  })
  mimeType!: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 204800,
    minimum: 1,
    maximum: 52428800,
  })
  @IsInt()
  @Min(1)
  @Max(50 * 1024 * 1024) // absolute max across all categories
  fileSize!: number;

  @ApiProperty({
    description: 'Upload category determining size/type constraints',
    enum: FileCategory,
    example: FileCategory.AVATAR,
  })
  @IsEnum(FileCategory)
  category!: FileCategory;

  @ApiPropertyOptional({
    description:
      'Feature 26: ADR-006 leaf school the file belongs to. Omit for ' +
      'tenant-wide content. The caller must hold a role scoped to this school.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('4')
  organizationId?: string;
}

/**
 * Response DTO for the presigned upload URL.
 */
export class UploadUrlResponseDto {
  @ApiProperty({
    description:
      'Feature 26 FR-012: id of the server-issued reservation. Send only this ' +
      'to POST /files/confirm; never persist the uploadUrl.',
    format: 'uuid',
  })
  intentId!: string;

  @ApiProperty({
    description: 'Presigned URL the client should PUT the file to',
    example: 'https://xyz.supabase.co/storage/v1/object/upload/sign/...',
  })
  uploadUrl!: string;

  @ApiProperty({
    description:
      'Deprecated (FR-012): server-selected storage path, kept only for ' +
      'clients not yet migrated to intentId. Clients must not persist it.',
    example: 'tenant-123/avatar/2026/abc-def.jpg',
    deprecated: true,
  })
  path!: string;

  @ApiProperty({
    description: 'Seconds until the presigned URL expires',
    example: 600,
  })
  expiresIn!: number;
}
