import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDefined,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * Lower-case underscored token (the `file_objects.purpose` CHECK shape). Rejects anything shaped like a URL, a
 * bucket path or a signed capability (no `/`, `:`, `?`, `=`, `.`), so a public URL
 * or caller-chosen storage location can never serve as an identity (FR-006,
 * BP-BLUEPRINT-0062-R02-AC-001).
 */
export const FILES_USE_TOKEN_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;

/** Typed reference to the business record the object is attached to. */
export class DurableProcessFileRecordRefDto {
  @ApiProperty({
    description:
      'Registered business record type (server-side resolver required). Never a URL or path.',
    example: 'admission_application',
    pattern: FILES_USE_TOKEN_PATTERN.source,
  })
  @IsString()
  @MaxLength(64)
  @Matches(FILES_USE_TOKEN_PATTERN)
  type!: string;

  @ApiProperty({ description: 'Business record UUID', format: 'uuid' })
  @IsUUID('4')
  id!: string;
}

/** POST /files/:id/attachments body (FR-006). */
export class DurableProcessAttachFileDto {
  @ApiProperty({ type: DurableProcessFileRecordRefDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => DurableProcessFileRecordRefDto)
  record_ref!: DurableProcessFileRecordRefDto;

  @ApiProperty({
    description:
      'Attachment purpose. Must equal the purpose the object was reserved for.',
    example: 'identity_document',
    pattern: FILES_USE_TOKEN_PATTERN.source,
  })
  @IsString()
  @MaxLength(64)
  @Matches(FILES_USE_TOKEN_PATTERN)
  purpose!: string;

  @ApiProperty({
    description:
      'Client intent id; a replay with the same intent returns the same link.',
    format: 'uuid',
  })
  @IsUUID('4')
  intent_id!: string;
}

/** 201 response: the link only. Never bytes, a path or a URL. */
export class DurableProcessAttachmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  object_id!: string;

  @ApiProperty()
  record_type!: string;

  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({
    description: 'True when this response replays an earlier identical intent',
  })
  replayed!: boolean;
}
