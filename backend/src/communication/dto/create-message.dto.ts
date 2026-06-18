import {
  IsString,
  IsArray,
  IsOptional,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMessageDto {
  @ApiProperty({ description: 'Message subject line', maxLength: 500 })
  @IsString()
  @MaxLength(500)
  subject!: string;

  @ApiProperty({ description: 'Message body content' })
  @IsString()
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
  @IsArray()
  @ArrayMaxSize(100, { message: 'recipients cannot exceed 100 per request' })
  @IsString({ each: true })
  recipients!: string[]; // Array of UUIDs for individual recipients

  @ApiProperty({
    description: 'Type of recipient targeting',
    enum: ['individual', 'role', 'class', 'all'],
  })
  @IsString()
  recipient_type!: 'individual' | 'role' | 'class' | 'all';

  @ApiPropertyOptional({
    description: 'Message priority level',
    enum: ['low', 'normal', 'high', 'urgent'],
  })
  @IsOptional()
  @IsString()
  priority?: 'low' | 'normal' | 'high' | 'urgent';
}
