import {
  IsString,
  IsArray,
  IsEnum,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SmsRecipientDto {
  @IsString()
  phone: string;

  @IsString()
  @IsOptional()
  name?: string;
}

export class SendSmsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SmsRecipientDto)
  recipients: SmsRecipientDto[];

  @IsString()
  message: string;

  @IsString()
  @IsOptional()
  senderId?: string;
}

export class SendBulkSmsDto {
  @IsEnum(['all_parents', 'class', 'grade_level', 'custom'])
  recipientType: 'all_parents' | 'class' | 'grade_level' | 'custom';

  @IsString()
  message: string;

  @IsArray()
  @IsOptional()
  filterIds?: string[];
}
