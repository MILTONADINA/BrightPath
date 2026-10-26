import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  MaxLength,
  IsUrl,
  IsNotEmpty,
  ValidateIf,
  registerDecorator,
  ValidationArguments,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ContentType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file',
  SYSTEM = 'system',
}

const hasAttachment = (o: CreateMessageDto): boolean =>
  Boolean(o.attachmentUrl || o.attachmentFileId);

/** A caption may be empty only when the message carries an attachment. */
function NonEmptyUnlessAttachment() {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'nonEmptyUnlessAttachment',
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown, args: ValidationArguments) =>
          hasAttachment(args.object as CreateMessageDto) ||
          (typeof value === 'string' && value.length > 0),
        defaultMessage: () => 'content should not be empty',
      },
    });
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
      'Message content (text body). Required unless an attachmentUrl or ' +
      'attachmentFileId is present (e.g. image-only messages), in which case ' +
      'it may be omitted or empty.',
    example: 'Hello, how is my child performing?',
    maxLength: 10000,
    required: false,
  })
  // With an attachment, content may be omitted or an empty caption; whenever
  // it IS sent it is still a bounded string. Without one it must be non-empty.
  @ValidateIf(
    (o: CreateMessageDto) => o.content !== undefined || !hasAttachment(o),
  )
  @IsString()
  @NonEmptyUnlessAttachment()
  @MaxLength(10000)
  content!: string;

  @ApiPropertyOptional({
    description:
      'Opaque id of a confirmed chat_attachment file (from POST /files/confirm) ' +
      'uploaded by the sender. Preferred over attachmentUrl.',
    example: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID('4')
  attachmentFileId?: string;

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
      'Transitional: the signed read URL returned by GET /files/:id for a ' +
      'chat_attachment the sender confirmed. Any other URL is rejected.',
    example: 'https://xyz.supabase.co/storage/v1/object/sign/uploads/...',
    maxLength: 2048,
  })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  attachmentUrl?: string;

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
