import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsIn,
  MaxLength,
} from 'class-validator';
import { CUSTOM_INVITATION_ROLE_INPUTS } from '../custom-invitation-role.policy';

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
}
