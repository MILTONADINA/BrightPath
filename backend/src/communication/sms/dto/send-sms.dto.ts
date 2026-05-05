import {
  IsString,
  IsArray,
  IsEnum,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SmsRecipientDto {
  @ApiProperty({ description: 'Recipient phone number' })
  @IsString()
  phone!: string;

  @ApiPropertyOptional({ description: 'Recipient name' })
  @IsString()
  @IsOptional()
  name?: string;
}

export class SendSmsDto {
  @ApiProperty({
    description: 'List of SMS recipients',
    type: [SmsRecipientDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SmsRecipientDto)
  recipients!: SmsRecipientDto[];

  @ApiProperty({ description: 'SMS message content' })
  @IsString()
  message!: string;

  @ApiPropertyOptional({ description: 'Sender ID for the SMS' })
  @IsString()
  @IsOptional()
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
