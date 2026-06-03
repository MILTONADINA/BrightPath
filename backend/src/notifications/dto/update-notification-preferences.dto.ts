import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateNotificationPreferencesDto {
  @ApiPropertyOptional({ description: 'Enable email notifications' })
  @IsOptional()
  @IsBoolean()
  email_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable SMS notifications' })
  @IsOptional()
  @IsBoolean()
  sms_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable push notifications (FCM/APNs)' })
  @IsOptional()
  @IsBoolean()
  push_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable WhatsApp notifications' })
  @IsOptional()
  @IsBoolean()
  whatsapp_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Receive grade release notifications' })
  @IsOptional()
  @IsBoolean()
  grade_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Receive attendance notifications' })
  @IsOptional()
  @IsBoolean()
  attendance_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Receive fee/payment notifications' })
  @IsOptional()
  @IsBoolean()
  fee_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Receive announcement notifications' })
  @IsOptional()
  @IsBoolean()
  announcement_notifications?: boolean;

  @ApiPropertyOptional({
    description: 'Enable quiet hours (no notifications during set times)',
  })
  @IsOptional()
  @IsBoolean()
  quiet_hours_enabled?: boolean;
}
