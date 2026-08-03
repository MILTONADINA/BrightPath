import { Prisma } from '@prisma/client';

interface InvitationIdentitySource {
  tenant_id: string;
  email: string | null;
  phone?: string | null;
  display_name: string;
  username: string;
}

const USER_NAME_MAX = 100;

function truncateCodePoints(value: string): string {
  return [...value].slice(0, USER_NAME_MAX).join('');
}

/**
 * Ensure FK-bearing public-domain writes can refer to a newly-created Supabase
 * identity. Existing mirrors are deliberately left untouched: this acceptance
 * path must neither rehome nor reactivate a shared identity.
 *
 * Legacy invitations may have no email, and public.users.email is NOT NULL.
 * When neither the persisted invitation nor signed JWT provides a real email,
 * fabricate nothing and return a null audit actor instead.
 */
export async function ensureInvitationPublicUser(
  tx: Prisma.TransactionClient,
  userId: string,
  invitation: InvitationIdentitySource,
  signedEmail?: string,
): Promise<string | null> {
  const existing = await tx.public_users.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (existing) return userId;

  const email = (invitation.email ?? signedEmail)?.trim().toLowerCase();
  const sourceName =
    invitation.display_name.trim() || invitation.username.trim();
  if (!email || !sourceName) return null;

  const [firstName, ...lastNameParts] = sourceName.split(/\s+/);
  await tx.public_users.create({
    data: {
      id: userId,
      tenant_id: invitation.tenant_id,
      email,
      phone: invitation.phone ?? null,
      first_name: truncateCodePoints(firstName),
      last_name: truncateCodePoints(lastNameParts.join(' ')),
    },
  });
  return userId;
}
