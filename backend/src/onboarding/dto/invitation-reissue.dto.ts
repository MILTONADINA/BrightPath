import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import {
  INVITATION_REVOKE_REASON_CLASSES,
  type InvitationRevokeReasonClass,
} from './invitation-revoke.dto';

/**
 * POST /invitations/:id/reissue (BP-INVITATION-REVOKE-001, FR-009).
 * Re-issue = revoke the pending invitation plus a NEW invitation; the
 * delivered token is never extended (OWNER-INVITE-001).
 */
export class Feature96InvitationReissueDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; re-issue is idempotent by it',
  })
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

/** Ids, status and expiry only: never the token, e-mail or display name. */
export class Feature96InvitationReissueResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The NEW invitation id' })
  invitation_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The revoked invitation this one replaces',
  })
  replaced_invitation_id!: string;

  @ApiProperty({ enum: ['pending'] })
  status!: 'pending';

  @ApiProperty({
    format: 'date-time',
    description: 'Fixed at issue: 72 hours, never extended',
  })
  expires_at!: string;

  @ApiProperty({
    description: 'New invitation version (base_version for a later revoke)',
  })
  version!: string;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description:
      'true when the mail operation accepted the new link, false when delivery is not confirmed, null on an idempotent replay (no second e-mail is sent)',
  })
  delivery_confirmed!: boolean | null;
}
