import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Invitation setup completion (BP-IDENTITY-RECOVERY-001 setup link). The token
 * is the single-use value from the invitation link; the password is the
 * initial password. The provider applies its own policy beyond the byte bound.
 */
export class CompleteSetupDto {
  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  invitationToken!: string;

  @ApiProperty({ maxLength: 1024 })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}
