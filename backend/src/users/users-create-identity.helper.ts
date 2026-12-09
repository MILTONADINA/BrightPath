import { BadRequestException } from '@nestjs/common';
import { exactInsensitive } from '../common/exact-identifier.helper';
import { readConfirmedProviderEmail } from '../auth/confirmed-provider-email.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  normalizeEmailForIdentity,
  SIGN_IN_EMAIL_MANAGED_MESSAGE,
} from './users-profile-email-identity.helper';

/**
 * Admin create of a profile for an existing auth account.
 *
 * INV-TENANCY-026: the stored email is the auth identity's sign-in email; a
 * requested email that differs from it is refused (400).
 * INV-TENANCY-027: the account must hold a pending, unexpired invitation to
 * this tenant for that email; otherwise the create is refused (400) and nothing
 * is written. Messages carry no identifiers.
 * INV-SEC-109: the account's address names the invitee only once the provider
 * confirmed it, read through readConfirmedProviderEmail (INV-AUTHZ-053's one
 * path); an unconfirmed account is refused before any invitation is matched.
 */
export async function resolveCreateIdentityEmail(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  requested: unknown,
): Promise<string> {
  const identityEmail = await readAuthIdentityEmail(prisma, userId);
  if (
    typeof requested !== 'string' ||
    !identityEmail ||
    normalizeEmailForIdentity(requested) !==
      normalizeEmailForIdentity(identityEmail)
  ) {
    throw new BadRequestException(SIGN_IN_EMAIL_MANAGED_MESSAGE);
  }

  const invitation = await prisma.user_invitations_v2.findFirst({
    where: {
      tenant_id: tenantId,
      email: exactInsensitive(identityEmail),
      status: 'pending',
      accepted_at: null,
      expires_at: { gt: new Date() },
    },
    select: { id: true },
  });
  if (!invitation) {
    throw new BadRequestException(
      'no pending invitation for this account in this tenant',
    );
  }
  return identityEmail;
}

/**
 * The auth identity (auth.users) is a platform-global record with no tenant
 * column, so it is read by id alone. Tenant binding is the pending invitation
 * check in resolveCreateIdentityEmail, which runs before anything is written.
 */
async function readAuthIdentityEmail(
  prisma: PrismaService,
  userId: string,
): Promise<string | null> {
  const authUser = await prisma.auth_users.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!authUser) {
    throw new BadRequestException('id must reference an existing auth user');
  }
  const confirmed = await readConfirmedProviderEmail(prisma, userId);
  if (
    !confirmed ||
    !authUser.email ||
    normalizeEmailForIdentity(authUser.email) !== confirmed
  ) {
    throw new BadRequestException(
      'the account sign-in email must be confirmed first',
    );
  }
  return authUser.email;
}
