import { IsBoolean, IsOptional } from 'class-validator';

/**
 * DTO for updating notification preferences
 * Used by PATCH /notifications/preferences
 */
export class UpdateNotificationPreferencesDto {
  // Channel preferences
  @IsOptional()
  @IsBoolean()
  email_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  sms_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  push_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsapp_enabled?: boolean;

  // Notification type preferences
  @IsOptional()
  @IsBoolean()
  grade_notifications?: boolean;

  @IsOptional()
  @IsBoolean()
  attendance_notifications?: boolean;

  @IsOptional()
  @IsBoolean()
  fee_notifications?: boolean;

  @IsOptional()
  @IsBoolean()
  announcement_notifications?: boolean;

  // Additional settings
  @IsOptional()
  @IsBoolean()
  quiet_hours_enabled?: boolean;
}
