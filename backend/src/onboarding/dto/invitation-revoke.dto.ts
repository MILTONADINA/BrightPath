import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

/** Reason classes only — never free text (FR-010: no identity data in audit). */
export const INVITATION_REVOKE_REASON_CLASSES = [
  'sent_in_error',
  'wrong_recipient',
  'wrong_role',
  'no_longer_required',
  'suspected_compromise',
] as const;
export type InvitationRevokeReasonClass =
  (typeof INVITATION_REVOKE_REASON_CLASSES)[number];

/** POST /invitations/:id/revoke (BP-INVITATION-REVOKE-001). */
export class Feature96InvitationRevokeDto {
  @ApiProperty({ description: 'Client intent id; revoke is idempotent by it' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    description:
      'Invitation version the actor saw (from the list); a changed invitation loses the compare-and-set',
  })
  @IsString()
  @MaxLength(40)
  @Matches(/^\d{1,20}$/, { message: 'base_version must be a version number' })
  base_version!: string;

  @ApiProperty({ enum: INVITATION_REVOKE_REASON_CLASSES })
  @IsIn(INVITATION_REVOKE_REASON_CLASSES)
  reason_class!: InvitationRevokeReasonClass;
}

export class Feature96InvitationRevokeResponseDto {
  @ApiProperty({ format: 'uuid' })
  invitation_id!: string;

  @ApiProperty({ enum: ['revoked'] })
  status!: 'revoked';

  @ApiProperty({ description: 'Invitation version after revocation' })
  version!: string;
}
