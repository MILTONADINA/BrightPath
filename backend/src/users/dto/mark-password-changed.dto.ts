import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * DTO for acknowledging a password change.
 * Used by POST /users/me/password-changed
 *
 * newPassword is mandatory and is applied to Supabase Auth before the forced
 * change flag is cleared. currentSessionId optionally preserves that one row.
 */
export class MarkPasswordChangedDto {
  @ApiProperty({
    description: 'New password to apply after password-policy validation',
  })
  @IsString()
  @MaxLength(200, { message: 'Password must not exceed 200 characters' })
  newPassword!: string;

  @ApiPropertyOptional({
    description: 'Current session ID to keep alive while terminating others',
  })
  @IsOptional()
  @IsUUID('4')
  currentSessionId?: string;
}
