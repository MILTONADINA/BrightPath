import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * DTO for acknowledging a password change.
 * Used by POST /users/me/password-changed
 *
 * Both fields are optional: when newPassword is present it is validated
 * against the password policy; when currentSessionId is present all OTHER
 * sessions are terminated, otherwise ALL sessions are terminated.
 */
export class MarkPasswordChangedDto {
  @ApiPropertyOptional({
    description: 'New password to validate against the password policy',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'Password must not exceed 200 characters' })
  newPassword?: string;

  @ApiPropertyOptional({
    description: 'Current session ID to keep alive while terminating others',
  })
  @IsOptional()
  @IsUUID('4')
  currentSessionId?: string;
}
