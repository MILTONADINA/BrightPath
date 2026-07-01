import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsBoolean, IsInt, IsIn, Min, Max } from 'class-validator';

/**
 * Body for updating the caller's own per-user security & privacy preferences
 * (partial). user_id/tenant_id are derived from the JWT, never sent by the
 * client. Only these keys are whitelisted; the global ValidationPipe runs
 * forbidNonWhitelisted, so any stray property is rejected.
 */
export class UpdateUserSecurityPreferencesDto {
  @ApiPropertyOptional({ description: 'Enable two-factor authentication' })
  @IsOptional()
  @IsBoolean()
  two_factor_enabled?: boolean;

  @ApiPropertyOptional({
    description: 'Preferred 2FA method',
    enum: ['sms', 'email', 'authenticator'],
  })
  @IsOptional()
  @IsIn(['sms', 'email', 'authenticator'])
  two_factor_method?: 'sms' | 'email' | 'authenticator';

  @ApiPropertyOptional({ description: 'Session timeout in minutes (1–1440)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  session_timeout_minutes?: number;

  @ApiPropertyOptional({ description: 'Auto log out after session timeout' })
  @IsOptional()
  @IsBoolean()
  auto_logout_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Remember this device' })
  @IsOptional()
  @IsBoolean()
  remember_device_enabled?: boolean;

  @ApiPropertyOptional({
    description: 'Profile visibility',
    enum: ['private', 'school', 'public'],
  })
  @IsOptional()
  @IsIn(['private', 'school', 'public'])
  profile_visibility?: 'private' | 'school' | 'public';

  @ApiPropertyOptional({ description: 'Allow anonymized data sharing' })
  @IsOptional()
  @IsBoolean()
  data_sharing_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Allow usage analytics tracking' })
  @IsOptional()
  @IsBoolean()
  analytics_tracking_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Notify on new login' })
  @IsOptional()
  @IsBoolean()
  login_alerts_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Notify on password change' })
  @IsOptional()
  @IsBoolean()
  password_change_alerts_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Notify on security events' })
  @IsOptional()
  @IsBoolean()
  security_alerts_enabled?: boolean;
}
