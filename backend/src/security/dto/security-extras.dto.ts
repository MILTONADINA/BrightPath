import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/** Query params for GET /security/login-attempts/:userId. */
export class LoginAttemptsQueryDto {
  @ApiPropertyOptional({ description: 'Max rows (1–100)', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Body for POST /security/mfa/:userId/backup-codes/validate. */
export class ValidateBackupCodeDto {
  @ApiProperty({ description: 'A single-use MFA backup recovery code' })
  @IsString()
  @MaxLength(64)
  code!: string;
}

/** Body for POST /security/2fa/verify (caller-scoped). */
export class Verify2faDto {
  @ApiProperty({
    description: 'TOTP code from the authenticator app, or a backup code',
  })
  @IsString()
  @MaxLength(64)
  code!: string;
}

/** Body for POST /security/devices/:userId/trusted. */
export class AddTrustedDeviceDto {
  @ApiProperty({ description: 'Stable device fingerprint' })
  @IsString()
  @MaxLength(512)
  device_fingerprint!: string;

  @ApiPropertyOptional({ description: 'Human-readable device name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  device_name?: string;

  @ApiPropertyOptional({ description: 'Device type (mobile, desktop, …)' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  device_type?: string;

  @ApiPropertyOptional({ description: 'Browser name/version' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  browser?: string;

  @ApiPropertyOptional({ description: 'Operating system' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  os?: string;

  @ApiPropertyOptional({ description: 'IP address at registration time' })
  @IsOptional()
  @IsString()
  @MaxLength(45)
  ip_address?: string;
}

/** Body for POST /security/devices/:userId/check. */
export class CheckTrustedDeviceDto {
  @ApiProperty({ description: 'Device fingerprint to look up' })
  @IsString()
  @MaxLength(512)
  fingerprint!: string;
}

/** Body for POST /security/visitors/check-in. */
export class CheckInVisitorDto {
  @ApiProperty({ description: 'Visitor full name' })
  @IsString()
  @MaxLength(255)
  visitor_name!: string;

  @ApiPropertyOptional({ description: 'Visitor phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  visitor_phone?: string;

  @ApiProperty({ description: 'Purpose of the visit' })
  @IsString()
  @MaxLength(500)
  purpose!: string;

  @ApiPropertyOptional({ description: 'Person/office being visited' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  visiting?: string;

  @ApiPropertyOptional({ description: 'Vehicle registration, if any' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  vehicle_registration?: string;
}

const INCIDENT_STATUSES = [
  'open',
  'reported',
  'investigating',
  'resolved',
  'closed',
];

/** Body for PATCH /security/incidents/:id (partial update). */
export class UpdateSecurityIncidentDto {
  @ApiPropertyOptional({ description: 'Incident title' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ description: 'Incident description' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ description: 'Incident type/category' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  incident_type?: string;

  @ApiPropertyOptional({
    description: 'Severity',
    enum: ['low', 'medium', 'high', 'critical'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['low', 'medium', 'high', 'critical'])
  severity?: string;

  @ApiPropertyOptional({ description: 'Location of the incident' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Status', enum: INCIDENT_STATUSES })
  @IsOptional()
  @IsString()
  @IsIn(INCIDENT_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Action taken to address the incident' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  action_taken?: string;

  @ApiPropertyOptional({ description: 'Resolution summary' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolution?: string;
}
