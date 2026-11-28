import type { Feature96InvitationReissueResponseDto } from './dto/invitation-reissue.dto';
import type { ReissuedInvitation } from './invitation-reissue.helper';

/** The response projection of InvitationReissueService, moved unchanged. */
export function reissueResponse(
  replacedId: string,
  reissued: ReissuedInvitation,
  delivered: boolean | null,
): Feature96InvitationReissueResponseDto {
  return {
    invitation_id: reissued.id,
    replaced_invitation_id: replacedId,
    status: 'pending',
    expires_at: reissued.expires_at.toISOString(),
    version: reissued.version,
    delivery_confirmed: delivered,
  };
}
