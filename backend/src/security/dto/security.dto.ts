import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, MaxLength, IsIn } from 'class-validator';

export class TerminateOtherSessionsDto {
  @ApiProperty({ description: 'Current session ID to keep alive' })
  @IsUUID('4')
  currentSessionId!: string;
}

export class LogSecurityEventDto {
  @ApiProperty({ description: 'Tenant ID' })
  @IsUUID('4')
  tenant_id!: string;

  @ApiPropertyOptional({ description: 'User ID associated with the event' })
  @IsOptional()
  @IsUUID('4')
  user_id?: string;

  @ApiProperty({ description: 'Type of security event' })
  @IsString()
  @MaxLength(255)
  event_type!: string;

  @ApiPropertyOptional({
    description: 'Severity level',
    enum: ['low', 'medium', 'high', 'critical'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['low', 'medium', 'high', 'critical'])
  severity?: string;

  @ApiProperty({ description: 'Human-readable description of the event' })
  @IsString()
  @MaxLength(2000)
  description!: string;

  @ApiPropertyOptional({ description: 'IP address of the request origin' })
  @IsOptional()
  @IsString()
  @MaxLength(45)
  ip_address?: string;
}

export class EnableMfaDto {
  @ApiProperty({ description: 'MFA method (e.g. totp, sms)', default: 'totp' })
  @IsString()
  @MaxLength(50)
  method!: string;
}

export class VerifyMfaDto {
  @ApiProperty({ description: 'TOTP code to verify' })
  @IsString()
  @MaxLength(10)
  code!: string;
}
