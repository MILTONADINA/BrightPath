import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsIn,
  MaxLength,
} from 'class-validator';
import { CUSTOM_INVITATION_ROLE_INPUTS } from '../custom-invitation-role.policy';
import { INVITATION_EXPIRY_HOURS } from '../invitation-token.helper';

export class CreateInvitationDto {
  @ApiProperty({
    description:
      'Email address that receives the secure account-setup invitation link.',
    format: 'email',
    maxLength: 255,
  })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({
    description: 'Governance identity role to assign to the invited user',
    enum: CUSTOM_INVITATION_ROLE_INPUTS,
    maxLength: 50,
  })
  @IsString()
  @IsIn(CUSTOM_INVITATION_ROLE_INPUTS)
  @MaxLength(50)
  role!: string;

  @ApiPropertyOptional({
    description: 'Username to pre-assign',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  username?: string;

  @ApiPropertyOptional({
    description: 'Display name for the user',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  display_name?: string;

  @ApiPropertyOptional({ description: 'Phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  /**
   * Deprecated and ignored: every invitation expires 72 hours after issue
   * (OWNER-INVITE-001). Any other value is rejected so callers learn the
   * window is fixed. The published default is the only accepted value so a
   * client that applies the documented default is not rejected. minimum/maximum
   * are kept as released because scripts/check-openapi-breaking.mjs treats
   * changes to them as breaking.
   */
  @ApiPropertyOptional({
    description:
      'DEPRECATED. Invitations always expire 72 hours after issue; 72 is the only accepted value and any other value is rejected with 400.',
    type: Number,
    deprecated: true,
    default: INVITATION_EXPIRY_HOURS,
    minimum: 1,
    maximum: 720,
  })
  @IsOptional()
  @IsIn([INVITATION_EXPIRY_HOURS])
  expires_in_hours?: number;
}
