import {
  IsString,
  IsArray,
  IsEnum,
  IsOptional,
  IsUUID,
  ValidateNested,
  ArrayMaxSize,
  ArrayMinSize,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  SMS_BROADCAST_INTENTS,
  type SmsBroadcastIntent,
} from '../sms-broadcast-intent';

export class SmsRecipientDto {
  @ApiProperty({ description: 'Recipient phone number' })
  @IsString()
  @MaxLength(20)
  phone!: string;

  @ApiPropertyOptional({ description: 'Recipient name' })
  @IsString()
  @IsOptional()
  @MaxLength(120)
  name?: string;
}

export class SendSmsDto {
  // Each recipient triggers one paid Africa's Talking API call, so the
  // recipient list is hard-capped to bound external SMS spend / quota use.
  @ApiProperty({
    description: 'List of SMS recipients (max 100)',
    type: [SmsRecipientDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SmsRecipientDto)
  recipients!: SmsRecipientDto[];

  // Cap message length so an enormous body cannot inflate per-message
  // segment count (and therefore billable cost) on every recipient.
  @ApiProperty({ description: 'SMS message content (max 1600 chars)' })
  @IsString()
  @MaxLength(1600)
  message!: string;

  @ApiPropertyOptional({ description: 'Sender ID for the SMS' })
  @IsString()
  @IsOptional()
  @MaxLength(64)
  senderId?: string;
}

export class SendBulkSmsDto {
  @ApiProperty({
    description: 'Type of recipient group',
    enum: ['all_parents', 'class', 'grade_level', 'custom'],
  })
  @IsEnum(['all_parents', 'class', 'grade_level', 'custom'])
  recipientType!: 'all_parents' | 'class' | 'grade_level' | 'custom';

  // R61-01: cap the bulk body too — this path fans the message out across a
  // SERVER-resolved group (all_parents = the whole tenant parent list), so an
  // unbounded body inflates billable segment count on EVERY recipient. Mirrors
  // the SendSmsDto.message cap (the single-message path was already hardened).
  @ApiProperty({ description: 'SMS message content (max 1600 chars)' })
  @IsString()
  @MaxLength(1600)
  message!: string;

  // R61-01: each id triggers a per-id recipient-resolution DB query
  // (class/grade_level), so bound the array size and require UUIDs (the only
  // consumers use them as class_section_id/grade_level_id; 'custom' ignores them).
  @ApiPropertyOptional({
    description: 'Filter identifiers for the recipient group (max 200 UUIDs)',
    type: [String],
  })
  @IsArray()
  @IsOptional()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  filterIds?: string[];

  @ApiPropertyOptional({
    description:
      'Broadcast intent; routine sends fail closed if consent cannot be verified',
    enum: SMS_BROADCAST_INTENTS,
    default: 'routine',
  })
  @IsEnum(SMS_BROADCAST_INTENTS)
  @IsOptional()
  intent?: SmsBroadcastIntent;
}
