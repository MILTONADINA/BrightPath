import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsBoolean,
  IsInt,
  IsArray,
  IsIn,
  Min,
  Max,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

/** Body for processing (approving/rejecting) a gate pass. */
export class ProcessGatePassDto {
  @ApiProperty({
    description: 'New status for the gate pass',
    enum: ['approved', 'rejected'],
  })
  @IsString()
  @IsIn(['approved', 'rejected'])
  status!: 'approved' | 'rejected';

  @ApiPropertyOptional({ description: 'Optional security note' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  security_notes?: string;
}

/** Body for updating tenant security settings (partial). */
export class UpdateSecuritySettingsDto {
  @ApiPropertyOptional({ description: 'Require MFA for all tenant users' })
  @IsOptional()
  @IsBoolean()
  require_mfa?: boolean;

  @ApiPropertyOptional({ description: 'Session timeout in minutes (1–1440)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  session_timeout_minutes?: number;

  @ApiPropertyOptional({ description: 'Minimum password length (6–128)' })
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(128)
  password_min_length?: number;

  @ApiPropertyOptional({ description: 'Require a special character' })
  @IsOptional()
  @IsBoolean()
  password_require_special?: boolean;

  @ApiPropertyOptional({ description: 'Max failed login attempts (1–20)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  max_login_attempts?: number;

  @ApiPropertyOptional({ description: 'Account lockout duration in minutes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  lockout_duration_minutes?: number;
}

/** Body for deleting a specific set of a user's sessions. */
export class DeleteSessionsDto {
  @ApiProperty({ description: 'Session IDs to terminate', type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  sessionIds!: string[];
}

/** Body for logging a sensitive action (re-auth audit trail). */
export class LogSensitiveActionDto {
  @ApiProperty({ description: 'Action type', enum: ['view', 'modify'] })
  @IsString()
  @IsIn(['view', 'modify'])
  action_type!: 'view' | 'modify';

  @ApiProperty({ description: 'Entity type the action targeted' })
  @IsString()
  @MaxLength(100)
  entity_type!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Entity ID the action targeted',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  entity_id?: string | null;
}

/** BP-SESSION-REVOKE-001: how many active sessions of the person were ended. */
export class PrincipalSessionRevokeResponseDto {
  @ApiProperty({ example: 2, description: 'Active sessions ended' })
  count!: number;
}
