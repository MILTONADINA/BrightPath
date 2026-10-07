import {
  IsString,
  IsEnum,
  IsInt,
  Min,
  Max,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  UPLOAD_FILE_NAME_MAX_LENGTH,
  UPLOAD_FILE_NAME_PATTERN,
} from '../upload-file-name.helper';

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
    description:
      'Original filename including extension, in any script. Display ' +
      'metadata only (INV-STORAGE-007): the server chooses the storage key ' +
      'and keeps at most a 1-16 character ASCII-alphanumeric extension from ' +
      'this name. Control characters and path separators are refused.',
    example: 'Essay (1).pdf',
    maxLength: UPLOAD_FILE_NAME_MAX_LENGTH,
  })
  @IsString()
  @MaxLength(UPLOAD_FILE_NAME_MAX_LENGTH)
  @Matches(UPLOAD_FILE_NAME_PATTERN, {
    message:
      'Filename must not contain control characters or path separators (/ or \\)',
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
}

/**
 * Response DTO for the presigned upload URL.
 */
export class UploadUrlResponseDto {
  @ApiProperty({
    description:
      'Opaque reservation id. Persist this (never the URL or path) and send ' +
      'it as reservationId to POST /files/confirm.',
    example: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
  })
  reservationId!: string;

  @ApiProperty({
    description: 'Presigned URL the client should PUT the file to',
    example: 'https://xyz.supabase.co/storage/v1/object/upload/sign/...',
  })
  uploadUrl!: string;

  @ApiProperty({
    description: 'Seconds until the presigned URL expires',
    example: 600,
  })
  expiresIn!: number;
}
