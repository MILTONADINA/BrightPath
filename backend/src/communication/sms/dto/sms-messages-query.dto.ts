import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Derived delivery status of a logged SMS broadcast. */
export const SMS_STATUSES = ['pending', 'sent', 'delivered', 'failed'] as const;
export type SmsStatus = (typeof SMS_STATUSES)[number];

/** Recipient category the portal filters by (no backing column — advisory). */
export const SMS_RECIPIENT_TYPES = [
  'student',
  'guardian',
  'staff',
  'custom',
] as const;
export type SmsRecipientType = (typeof SMS_RECIPIENT_TYPES)[number];

export class SmsMessagesQueryDto {
  @ApiPropertyOptional({ enum: SMS_STATUSES })
  @IsOptional()
  @IsEnum(SMS_STATUSES)
  status?: SmsStatus;

  @ApiPropertyOptional({ enum: SMS_RECIPIENT_TYPES })
  @IsOptional()
  @IsEnum(SMS_RECIPIENT_TYPES)
  recipientType?: SmsRecipientType;

  @ApiPropertyOptional({ minimum: 1, maximum: 1000, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;
}
