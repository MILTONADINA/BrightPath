import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

/** Existing invitation tokens are 64 hex characters; the bound is deliberately wider. */
export const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,255}$/;

/** INV-SEC-030: the invitation capability travels in a body, never a URL path or query. */
export class BffInvitationPreviewDto {
  @ApiProperty({ maxLength: 255, pattern: INVITATION_TOKEN_PATTERN.source })
  @IsString()
  @MaxLength(255)
  @Matches(INVITATION_TOKEN_PATTERN)
  token!: string;
}

export class BffInvitationAcceptDto {
  @ApiProperty({ maxLength: 255, pattern: INVITATION_TOKEN_PATTERN.source })
  @IsString()
  @MaxLength(255)
  @Matches(INVITATION_TOKEN_PATTERN)
  token!: string;

  @ApiProperty({ minLength: 1, maxLength: 200, format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password!: string;
}
