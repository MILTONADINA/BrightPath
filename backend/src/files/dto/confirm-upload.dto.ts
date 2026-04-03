import {
  IsString,
  IsEnum,
  IsOptional,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from './upload-url.dto';

/**
 * DTO for confirming a completed file upload.
 * After the client has uploaded the file to the presigned URL,
 * it calls this endpoint to register metadata in the database.
 */
export class ConfirmUploadDto {
  @ApiProperty({
    description: 'Storage path returned from the upload-url endpoint',
    example: 'tenant-123/avatar/2026/abc-def.jpg',
    maxLength: 512,
  })
  @IsString()
  @MaxLength(512)
  path!: string;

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
}
