import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  MaxLength,
  IsUrl,
  IsNotEmpty,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ContentType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file',
  SYSTEM = 'system',
}

export class CreateMessageDto {
  @ApiProperty({
    description: 'Conversation this message belongs to',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  conversationId!: string;

  @ApiProperty({
    description:
      'Message content (text body). May be an empty string only when an ' +
      'attachmentFileId is present (e.g. image-only messages); otherwise required.',
    example: 'Hello, how is my child performing?',
    maxLength: 10000,
  })
  @IsString()
  // Non-emptiness is required only when there is no attachment. Image/file
  // messages legitimately carry an empty caption + an attachmentFileId, so the
  // @IsNotEmpty() check is skipped once an attachment is named (a URL is then
  // refused by the service with a field error, feature-09 FR-025).
  @ValidateIf((o: CreateMessageDto) => !o.attachmentUrl && !o.attachmentFileId)
  @IsNotEmpty()
  @MaxLength(10000)
  content!: string;

  @ApiPropertyOptional({
    description: 'Content type of the message',
    enum: ContentType,
    default: ContentType.TEXT,
  })
  @IsOptional()
  @IsEnum(ContentType)
  contentType?: ContentType;

  @ApiPropertyOptional({
    description:
      'Deprecated and refused (feature-09 FR-025): a URL is never attachment ' +
      'identity. Any value is rejected with VALIDATION.FIELD_INVALID; send ' +
      'attachmentFileId instead.',
    example: 'https://storage.example.com/messages/file.pdf',
    deprecated: true,
  })
  @IsOptional()
  @IsUrl()
  attachmentUrl?: string;

  @ApiPropertyOptional({
    description:
      'Id of a USABLE chat attachment the sender uploaded through the file ' +
      'lifecycle in the same tenant and school (BP-FILE-ATTACH-001). It is ' +
      'linked to this message only; a file linked elsewhere is refused.',
    example: 'b2c3d4e5-f6a7-4890-abcd-ef1234567890',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  attachmentFileId?: string;

  @ApiProperty({
    description:
      'Client-generated unique ID for idempotent message creation. ' +
      'If a message with this ID already exists, the existing message is returned.',
    example: 'client-uuid-1234-5678',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  clientMessageId!: string;

  @ApiPropertyOptional({
    description: 'ID of the message being replied to',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  @IsOptional()
  @IsUUID()
  replyToId?: string;
}
