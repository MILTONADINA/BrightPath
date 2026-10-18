import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MessageSenderDto {
  @ApiProperty({ description: 'User ID of the sender' })
  id!: string;

  @ApiPropertyOptional({ description: 'Display name of the sender' })
  displayName?: string;
}

export class MessageResponseDto {
  @ApiProperty({ description: 'Message ID' })
  id!: string;

  @ApiProperty({ description: 'Conversation ID' })
  conversationId!: string;

  @ApiProperty({ description: 'Sender information', type: MessageSenderDto })
  sender!: MessageSenderDto;

  @ApiProperty({ description: 'Message content' })
  content!: string;

  @ApiProperty({ description: 'Content type (text, image, file, system)' })
  contentType!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Attachment URL if present',
  })
  attachmentUrl?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Client-generated message ID for idempotency',
  })
  clientMessageId?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'ID of the message being replied to',
  })
  replyToId?: string | null;

  @ApiProperty({ description: 'Whether the message has been edited' })
  isEdited!: boolean;

  @ApiProperty({ description: 'Message creation timestamp' })
  createdAt!: string;

  @ApiPropertyOptional({ description: 'Message last update timestamp' })
  updatedAt?: string;
}

export class ConversationResponseDto {
  @ApiProperty({ description: 'Conversation ID' })
  id!: string;

  @ApiProperty({ description: 'Conversation type (direct or group)' })
  type!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Conversation title (for group conversations)',
  })
  title?: string | null;

  @ApiProperty({ description: 'List of participant user IDs' })
  participants!: ConversationParticipantDto[];

  @ApiPropertyOptional({ description: 'Last message in the conversation' })
  lastMessage?: MessageResponseDto | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Timestamp of last message',
  })
  lastMessageAt?: string | null;

  @ApiProperty({
    description: 'Number of unread messages for the requesting user',
  })
  unreadCount!: number;

  @ApiProperty({ description: 'Conversation creation timestamp' })
  createdAt!: string;
}

export class ConversationParticipantDto {
  @ApiProperty({ description: 'User ID' })
  userId!: string;

  @ApiPropertyOptional({ description: 'Display name' })
  displayName?: string;

  @ApiProperty({ description: 'Role in conversation (member, admin)' })
  role!: string;

  @ApiProperty({ description: 'When the user joined' })
  joinedAt!: string;
}

export class PaginatedMessagesResponseDto {
  @ApiProperty({ description: 'List of messages', type: [MessageResponseDto] })
  data!: MessageResponseDto[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Cursor for next page (ID of oldest message returned)',
  })
  nextCursor?: string | null;

  @ApiProperty({ description: 'Whether there are more messages' })
  hasMore!: boolean;
}

export class ConversationPageMetaDto {
  @ApiProperty({ description: 'Total conversations visible to the caller' })
  total!: number;

  @ApiProperty({ description: 'Maximum rows returned in this page' })
  limit!: number;

  @ApiProperty({ description: 'Whether another page is available' })
  hasMore!: boolean;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Opaque cursor for the next page',
  })
  nextCursor?: string | null;
}

export class PaginatedConversationsResponseDto {
  @ApiProperty({
    description: 'Conversation rows in this page',
    type: [ConversationResponseDto],
  })
  data!: ConversationResponseDto[];

  @ApiProperty({
    description: 'Authoritative pagination metadata',
    type: ConversationPageMetaDto,
  })
  meta!: ConversationPageMetaDto;
}
