import { ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PrismaService } from '../prisma/prisma.service';
import { OnboardingInvitationAcceptanceService } from '../onboarding/onboarding-invitation-acceptance.service';
import { hashInvitationToken } from '../onboarding/invitation-token.helper';
import type { BffCeremonyDeps } from './bff-setup.helper';

/**
 * Production adapters for the setup ceremony. Lookups are exact-match and
 * scoped to pending, unexpired invitations; the password write is the only
 * provider admin call and runs after the invitation is accepted.
 */
export function createBffCeremonyDeps(
  prisma: PrismaService,
  client: SupabaseClient,
): BffCeremonyDeps {
  return {
    acceptance: new OnboardingInvitationAcceptanceService(prisma),
    invitations: {
      emailFor: async (token) => {
        const row = await prisma.user_invitations_v2.findFirst({
          where: {
            invitation_token: hashInvitationToken(token),
            status: 'pending',
            expires_at: { gt: new Date() },
          },
          select: { email: true },
        });
        return row?.email ?? null;
      },
    },
    users: {
      idFor: async (email) => {
        // Literal lower-case equality (no ILIKE wildcards), as in loginIdentity.
        const rows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM auth.users WHERE lower(email) = lower(${email}::text)
            AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
          LIMIT 2`);
        return rows.length === 1 ? rows[0].id : null;
      },
    },
    admin: {
      setPassword: async (userId, password) => {
        const { error } = await client.auth.admin.updateUserById(userId, {
          password,
        });
        if (error)
          throw new ServiceUnavailableException(
            'Identity provider is unavailable',
          );
      },
    },
  };
}
