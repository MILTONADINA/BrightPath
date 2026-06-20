import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Update communication settings. The portal posts a partial object in one of
 * two vocabularies — the school-settings page uses `enable_sms/enable_email/
 * enable_whatsapp`, the communication dialog uses `require_approval` (and the
 * richer client uses `sms_enabled/.../push_enabled/default_channel`). Every
 * field is optional; the service maps each to its per-channel row (or the
 * global meta row) and re-reads the aggregate. `tenant_id` is accepted (the
 * school-settings client sends it) but ignored — the tenant is derived from the
 * JWT, never the body.
 */
export class UpdateCommunicationSettingsDto {
  @ApiPropertyOptional({
    description: 'Ignored — tenant is derived from the JWT.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() enable_sms?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() sms_enabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enable_email?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() email_enabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enable_whatsapp?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() whatsapp_enabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() push_enabled?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() require_approval?: boolean;

  @ApiPropertyOptional({ example: 'email' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  default_channel?: string;

  // Communications-policy toggles (Admin → Communications Policies page).
  // Stored in the tenant's global meta row; all optional/partial.
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  parents_can_message_teachers?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  parents_can_message_principal?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  teachers_can_message_parents?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  require_mass_message_approval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allow_cross_department?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  principal_can_broadcast?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hod_can_broadcast_department?: boolean;
}
