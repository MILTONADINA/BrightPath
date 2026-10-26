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
  ValidateIf,
  registerDecorator,
  ValidationArguments,
} from 'class-validator';

/** Exactly one of reservationId / path identifies the upload being confirmed. */
function ExactlyOneIdentifier() {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'exactlyOneUploadIdentifier',
      target: target.constructor,
      propertyName,
      validator: {
        validate: (_value: unknown, args: ValidationArguments) => {
          const dto = args.object as ConfirmUploadDto;
          return (dto.reservationId !== undefined) !== (dto.path !== undefined);
        },
        defaultMessage: () =>
          'send exactly one of reservationId or path (reservationId preferred)',
      },
    });
}
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from './upload-url.dto';

/**
 * DTO for confirming a completed file upload.
 * After the client has uploaded the file to the presigned URL,
 * it calls this endpoint to register metadata in the database.
 */
export class ConfirmUploadDto {
  @ApiPropertyOptional({
    description:
      'Opaque reservation id returned by POST /files/upload-url. Preferred; ' +
      'the server resolves the storage path it chose at reservation time. ' +
      'Send exactly one of reservationId or path (400 otherwise).',
    example: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
  })
  // Validated when it is sent or when `path` is absent, so the exclusivity
  // failure (both or neither) is reported on the preferred identifier rather
  // than on an unrelated field.
  @ValidateIf(
    (o: ConfirmUploadDto) =>
      o.path === undefined || o.reservationId !== undefined,
  )
  @ExactlyOneIdentifier()
  @IsUUID('4')
  reservationId?: string;

  @ApiPropertyOptional({
    description:
      'Transitional: storage path returned from the upload-url endpoint. Only ' +
      'for clients that checkpointed a path before reservation ids existed. ' +
      'Send exactly one of reservationId or path (400 otherwise).',
    example: 'tenant-123/avatar/2026/abc-def.jpg',
    maxLength: 512,
  })
  @ValidateIf((o: ConfirmUploadDto) => o.reservationId === undefined)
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
