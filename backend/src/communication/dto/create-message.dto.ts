import {
  IsString,
  IsArray,
  IsUUID,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// The qualified name prevents Swagger from replacing this broadcast-style body
// with the conversations module's conversationId/content message contract.
export class CommunicationCreateMessageDto {
  @ApiProperty({ description: 'Message subject line', maxLength: 500 })
  @IsString()
  @MaxLength(500)
  subject!: string;

  @ApiProperty({ description: 'Message body content', maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  body!: string;

  // R10-10-sib: MessagesService.create fans this array straight into
  // message_recipients.createMany — the same unbounded-fan-out class as the
  // broadcast filter_ids. Mirror the AddRecipientsDto.recipients cap
  // (@ArrayMaxSize(100)) so one request can't write an unbounded recipient set.
  @ApiProperty({
    description: 'Array of recipient identifiers (UUIDs)',
    type: [String],
    maxItems: 100,
  })
  // R10-DTO-uuid: every element is fed straight into MessagesService.create's
  // tenant-scoped profiles lookup (an in-list filter on profiles.id, which is
  // @db.Uuid). A non-canonical value passes @IsString but
  // makes Prisma throw 'Malformed UUID' -> HTTP 500. Validate the id shape here
  // so bad recipients 400 at the edge. Uses 'all' (not '4') to mirror the
  // sibling AddRecipientsDto/RecipientItemDto @IsUUID() default and avoid
  // falsely rejecting valid non-v4 profile ids.
  @IsArray()
  @ArrayMaxSize(100, { message: 'recipients cannot exceed 100 per request' })
  @IsUUID('all', { each: true })
  recipients!: string[]; // Array of UUIDs for individual recipients

  @ApiProperty({
    description: 'Type of recipient targeting',
    enum: ['individual', 'role', 'class', 'all'],
  })
  @IsString()
  recipient_type!: 'individual' | 'role' | 'class' | 'all';
}

export interface CommunicationServiceMessageInput {
  tenant_id: string;
  sender_id: string;
  subject: string;
  body: string;
  recipients?: string[];
  recipient_type?: CommunicationCreateMessageDto['recipient_type'];
}
