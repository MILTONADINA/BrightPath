import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsUUID,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { IsNotCapabilityUrl } from '../../common/decorators/is-not-capability-url.decorator';

export class CreateUserDto {
  // The profiles PK is a non-defaulted FK to the auth user (auth_users.id); the
  // caller must supply the already-created auth user's UUID. (Role assignment is
  // NOT a profiles column — it is granted separately via /user-roles, which is
  // role-ceiling enforced; there is no profiles.role to set here.)
  @ApiProperty({
    description: 'Auth user UUID (must reference an existing auth user)',
    format: 'uuid',
  })
  @IsUUID()
  @IsNotEmpty()
  id!: string;

  @ApiProperty({ description: 'User email address' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiPropertyOptional({ description: 'Full name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  full_name?: string;

  @ApiPropertyOptional({ description: 'Tenant ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({
    description:
      'School the profile is filed under. Required when the creator is scoped to several schools; must be within the creator scope (or the tenant, for a tenant-wide creator).',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional({ description: 'Full name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  full_name?: string;

  @ApiPropertyOptional({ description: 'Phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Avatar URL', maxLength: 2048 })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsNotCapabilityUrl()
  avatar_url?: string;
}
