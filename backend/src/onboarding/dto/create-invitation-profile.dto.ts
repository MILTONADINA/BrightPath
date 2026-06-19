import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsString,
  IsEmail,
  IsOptional,
  MaxLength,
} from 'class-validator';

/**
 * Create the new user's profile during invitation acceptance
 * (POST /onboarding/invitation-profile). tenant_id is NOT accepted from the
 * body — it is forced to the caller's JWT tenant server-side.
 */
export class CreateInvitationProfileDto {
  @ApiProperty({ description: 'New user (auth) id', format: 'uuid' })
  @IsUUID('4')
  id!: string;

  @ApiPropertyOptional({ description: 'Ignored — tenant enforced from JWT' })
  @IsOptional()
  tenant_id?: string;

  @ApiPropertyOptional({
    description: 'Organization / school id',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4')
  school_id?: string;

  @ApiProperty({ description: 'Full name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  full_name!: string;

  @ApiProperty({ description: 'Email address' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ description: 'Phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @ApiPropertyOptional({ description: 'Date of birth (ISO date)' })
  @IsOptional()
  @IsString()
  date_of_birth?: string | null;

  @ApiPropertyOptional({ description: 'Gender', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string | null;
}
