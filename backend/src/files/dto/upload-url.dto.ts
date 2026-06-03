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
 * Allowed MIME types per category.
 * Patterns ending with /* are prefix-matched at validation time.
 */
export const ALLOWED_MIME_TYPES: Record<FileCategory, string[]> = {
  [FileCategory.AVATAR]: ['image/jpeg', 'image/png', 'image/webp'],
  [FileCategory.DOCUMENT]: ['application/pdf', 'image/jpeg', 'image/png'],
  [FileCategory.ASSIGNMENT]: [
    'application/pdf',
    'image/*',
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
 * Supports wildcard patterns like "image/*".
 */
export function isMimeTypeAllowed(
  mimeType: string,
  category: FileCategory,
): boolean {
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
}

/**
 * Response DTO for the presigned upload URL.
 */
export class UploadUrlResponseDto {
  @ApiProperty({
    description: 'Presigned URL the client should PUT the file to',
    example: 'https://xyz.supabase.co/storage/v1/object/upload/sign/...',
  })
  uploadUrl!: string;

  @ApiProperty({
    description:
      'Storage path of the file (use this when confirming the upload)',
    example: 'tenant-123/avatar/2026/abc-def.jpg',
  })
  path!: string;

  @ApiProperty({
    description: 'Seconds until the presigned URL expires',
    example: 600,
  })
  expiresIn!: number;
}
