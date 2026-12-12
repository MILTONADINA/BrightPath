import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Body of POST /identity/users/:userId/recovery-link. */
export class IdentityRecoveryLinkIssueDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'One id per click. A repeat of an intent that already issued answers without a link; to replace a lost link, send a new intent.',
  })
  @IsUUID()
  intent_id!: string;
}

/**
 * 201 response of POST /identity/users/:userId/recovery-link (INV-SEC-220): the
 * one-time reset link (token in the URL fragment) appears here and nowhere
 * else; it is never stored, logged, audited or replayed.
 */
export class IdentityRecoveryLinkIssuedDto {
  @ApiProperty({ format: 'uuid' }) user_id!: string;

  @ApiPropertyOptional({
    description:
      'One-time password-reset link for the account. Returned once, to the authenticated administrator only, on the first call of an intent; never stored, logged or cached.',
  })
  recovery_link?: string;

  @ApiProperty({
    description:
      'True when this response carries the link; false on a replay of the intent',
  })
  link_shown!: boolean;
}
