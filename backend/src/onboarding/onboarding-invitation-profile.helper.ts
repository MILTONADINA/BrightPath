import type { Prisma } from '@prisma/client';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import {
  CROSS_TENANT_ACCOUNT,
  InvitationAcceptanceGuardError,
} from './onboarding-invitation-acceptance.guard';

/** The caller's existing profile, as read for acceptance (own id, no tenant scope). */
export interface AcceptanceExistingProfile {
  tenant_id: string | null;
  organization_id: string | null;
  full_name: string | null;
  email: string | null;
}

interface AcceptanceInvitation {
  tenant_id: string;
  display_name: string;
  email: string | null;
}

/** Minimal write surface the profile write needs; the transaction client satisfies it. */
export interface AcceptanceProfileWriter {
  $executeRaw: Prisma.TransactionClient['$executeRaw'];
  profiles: {
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
    updateMany(args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }): Promise<{ count: number }>;
  };
}

/**
 * INV-TENANCY-022: an accepted invitation may fill an empty profile field but
 * never overwrites an established name, organization or email. The tenant
 * predicate on updateMany keeps a concurrent foreign-tenant write from landing.
 */
export async function writeAcceptedProfile(
  tx: AcceptanceProfileWriter,
  userId: string,
  invitation: AcceptanceInvitation,
  organizationId: string | null,
  existing: AcceptanceExistingProfile | null,
): Promise<void> {
  if (!existing) {
    await tx.profiles.create({
      data: {
        id: userId,
        tenant_id: invitation.tenant_id,
        organization_id: organizationId,
        full_name: invitation.display_name,
        email: invitation.email,
      },
    });
    return;
  }
  // The tenant is always written under the guarded predicate: for a same-tenant
  // profile it is a no-op value, but it keeps the re-check that refuses a
  // concurrent tenant change (count !== 1) on every existing-profile path.
  const fill: Record<string, unknown> = {
    tenant_id: invitation.tenant_id,
    ...(existing.organization_id ? {} : { organization_id: organizationId }),
    ...(existing.full_name ? {} : { full_name: invitation.display_name }),
    ...(existing.email ? {} : { email: invitation.email }),
  };
  await declareProfileTenantBinding(tx, 'invitation_accept');
  const updated = await tx.profiles.updateMany({
    where: {
      id: userId,
      OR: [{ tenant_id: invitation.tenant_id }, { tenant_id: null }],
    },
    data: fill,
  });
  if (updated.count !== 1) {
    throw new InvitationAcceptanceGuardError(CROSS_TENANT_ACCOUNT);
  }
}
