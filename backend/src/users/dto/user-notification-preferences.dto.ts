import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * Self-service notification + consent preferences (POST /users/notification-preferences
 * and POST /users/:userId/notification-preferences).
 *
 * Accepts BOTH naming styles the portal emits:
 *  - parent dashboard:  email_notifications / sms_notifications / whatsapp_notifications
 *  - student portal:     email_enabled / sms_enabled / whatsapp_enabled
 *
 * Channel toggles persist to public.notification_preferences; consent flags
 * (photo_consent, data_sharing_consent, marketing_*) persist to profiles.consents
 * since they are not notification-channel columns.
 */
export class UpsertUserNotificationPreferencesDto {
  // ----- channel toggles (both naming styles) -----
  @ApiPropertyOptional({ description: 'Enable email notifications' })
  @IsOptional()
  @IsBoolean()
  email_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable email notifications (alias)' })
  @IsOptional()
  @IsBoolean()
  email_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Enable SMS notifications' })
  @IsOptional()
  @IsBoolean()
  sms_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable SMS notifications (alias)' })
  @IsOptional()
  @IsBoolean()
  sms_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Enable WhatsApp notifications' })
  @IsOptional()
  @IsBoolean()
  whatsapp_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable WhatsApp notifications (alias)' })
  @IsOptional()
  @IsBoolean()
  whatsapp_notifications?: boolean;

  // ----- consent flags (stored in profiles.consents) -----
  @ApiPropertyOptional({ description: 'Receive marketing emails' })
  @IsOptional()
  @IsBoolean()
  marketing_emails?: boolean;

  @ApiPropertyOptional({ description: 'Receive marketing communications' })
  @IsOptional()
  @IsBoolean()
  marketing_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Consent to photo usage' })
  @IsOptional()
  @IsBoolean()
  photo_consent?: boolean;

  @ApiPropertyOptional({ description: 'Consent to data sharing' })
  @IsOptional()
  @IsBoolean()
  data_sharing_consent?: boolean;
}
