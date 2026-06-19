import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEmail, MaxLength } from 'class-validator';

/**
 * Admin update of another user's profile (PUT /profiles/:id).
 *
 * Used by the admin EditUserRoleDialog. tenant_id in the body is IGNORED — the
 * target profile is verified to belong to the caller's JWT tenant before any
 * write, so an admin can only edit profiles inside their own tenant.
 */
export class UpdateProfileAdminDto {
  @ApiPropertyOptional({ description: 'Full name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  full_name?: string;

  @ApiPropertyOptional({ description: 'Email address' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: 'Phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Ignored — tenant enforced from JWT' })
  @IsOptional()
  tenant_id?: string;
}
