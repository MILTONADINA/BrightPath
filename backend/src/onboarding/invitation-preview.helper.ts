import { InvitationPreviewResponseDto } from './dto/invitation-preview-response.dto';

export const INVITATION_PREVIEW_SELECT = {
  username: true,
  display_name: true,
  email: true,
  role: true,
  status: true,
  expires_at: true,
} as const;

interface InvitationPreviewRecord {
  username: string;
  display_name: string;
  email: string | null;
  role: string;
  status: string;
  expires_at: Date;
}

/**
 * Explicitly map the public bearer-token response so a future broad Prisma
 * query cannot leak tenant, inviter, token, notes, or internal timestamps.
 */
export function toInvitationPreview(
  invitation: InvitationPreviewRecord,
): InvitationPreviewResponseDto {
  return {
    username: invitation.username,
    display_name: invitation.display_name,
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expires_at: invitation.expires_at,
  };
}
