import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  MaxLength,
  IsNotEmpty,
  IsUrl,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ConversationType {
  DIRECT = 'direct',
  GROUP = 'group',
}

export enum ConversationMessageType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file',
}

/** Body for POST /conversations — create a direct or group conversation. */
export class CreateConversationDto {
  @ApiProperty({ enum: ConversationType, default: ConversationType.DIRECT })
  @IsEnum(ConversationType)
  type!: ConversationType;

  @ApiPropertyOptional({ description: 'Group conversation title' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiProperty({
    description:
      'User IDs to add as participants (creator added automatically)',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  participant_ids!: string[];
}

/** Body for POST /conversations/:id/messages — send a message. */
export class SendConversationMessageDto {
  // Optional: the only route (POST /conversations/:id/messages) always
  // overrides this from the path :id, and the portal composer omits it — a
  // required @IsUUID here 400'd every send under forbidNonWhitelisted.
  @ApiPropertyOptional({ description: 'Conversation this message belongs to' })
  @IsOptional()
  @IsUUID()
  conversation_id?: string;

  @ApiProperty({
    description:
      'Stable client-generated identity reused for every retry of this logical send',
    maxLength: 64,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  clientMessageId!: string;

  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  content!: string;

  @ApiPropertyOptional({ enum: ConversationMessageType })
  @IsOptional()
  @IsEnum(ConversationMessageType)
  message_type?: ConversationMessageType;

  @ApiPropertyOptional({
    description:
      'Deprecated and refused (feature-09 FR-025): a URL is never attachment ' +
      'identity; send attachment_file_id instead.',
    deprecated: true,
  })
  @IsOptional()
  @IsUrl()
  attachment_url?: string;

  @ApiPropertyOptional({
    description:
      'Id of a USABLE chat attachment the sender uploaded through the file ' +
      'lifecycle in the same tenant and school (BP-FILE-ATTACH-001).',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  attachment_file_id?: string;
}

/** Body for PATCH /conversations/messages/:id — edit a message. */
export class EditConversationMessageDto {
  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  content!: string;
}

/** Body for POST /conversations/:id/participants — add participants. */
export class AddParticipantsDto {
  @ApiProperty({ description: 'User IDs to add', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  userIds!: string[];
}
