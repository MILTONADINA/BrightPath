import {
  IsString,
  IsArray,
  IsEnum,
  IsOptional,
  ValidateNested,
  ArrayMaxSize,
  ArrayMinSize,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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

  @ApiProperty({ description: 'SMS message content' })
  @IsString()
  message!: string;

  @ApiPropertyOptional({
    description: 'Filter identifiers for the recipient group',
    type: [String],
  })
  @IsArray()
  @IsOptional()
  filterIds?: string[];
}
