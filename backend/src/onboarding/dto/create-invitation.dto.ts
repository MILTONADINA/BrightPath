import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsObject,
  IsNumber,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

export class CreateInvitationDto {
  @ApiPropertyOptional({
    description:
      'Email address for the invitation. Optional — when omitted the ' +
      'invited user logs in with their username only.',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiProperty({ description: 'Role to assign to the invited user' })
  @IsString()
  @MaxLength(50)
  role!: string;

  @ApiPropertyOptional({ description: 'Username to pre-assign' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  username?: string;

  @ApiPropertyOptional({ description: 'Display name for the user' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  display_name?: string;

  @ApiPropertyOptional({ description: 'Temporary password' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  temp_password?: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({
    description: 'Delivery channel (e.g. email, sms, whatsapp)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  channel?: string;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Hours until invitation expires',
    default: 72,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(720)
  expires_in_hours?: number;
}
