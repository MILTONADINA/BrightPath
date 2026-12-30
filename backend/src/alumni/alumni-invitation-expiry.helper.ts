import type { PrismaService } from '../prisma/prisma.service';
import type { AlumniOecDeps } from './alumni-onboarding-events-contribution.helper';

export const INVITATION_EXPIRY_BATCH = 100;

export interface Scope {
  tenant_id: string;
  organization_id: string;
}

/**
 * The eligibility no longer accepts EXPIRED (withdrawn or already settled) but
 * the invitation is still ISSUED past expiry: retire only the invitation so a
 * stuck row cannot starve later batches. Eligibility and profile untouched.
 */
export async function retireInvitationOnly(
  deps: AlumniOecDeps,
  scope: Scope,
  invitationId: string,
  now: Date,
) {
  return deps.prisma.$transaction(async (tx) => {
    const moved = await tx.alumni_invitations.updateMany({
      where: {
        ...scope,
        id: invitationId,
        state: 'ISSUED',
        expires_at: { lte: now },
      },
      data: { state: 'EXPIRED', updated_at: now },
    });
    if (moved.count !== 1) return false;
    await deps.audit.logAwait(
      {
        tenantId: scope.tenant_id,
        userId: null,
        action: 'UPDATE',
        resourceType: 'alumni.invitation.denied',
        resourceId: invitationId,
        schoolId: scope.organization_id,
        changes: { outcome: 'EXPIRED', eligibility: 'unchanged' },
      },
      { tx },
    );
    return true;
  });
}

/** Due ISSUED invitations of one leaf school, oldest first, at most `limit` (<= 100). */
export function findDueInvitations(
  prisma: PrismaService,
  scope: Scope,
  now: Date,
  limit: number,
) {
  return prisma.alumni_invitations.findMany({
    where: {
      tenant_id: scope.tenant_id,
      organization_id: scope.organization_id,
      state: 'ISSUED',
      expires_at: { lte: now },
    },
    select: { id: true },
    orderBy: [{ expires_at: 'asc' }, { id: 'asc' }],
    take: Math.max(0, Math.min(limit, INVITATION_EXPIRY_BATCH)),
  });
}

/** Tenant/school pairs with due invitations (scope discovery only, no payload). */
export function findDueScopes(prisma: PrismaService, now: Date) {
  return prisma.alumni_invitations.findMany({
    where: { state: 'ISSUED', expires_at: { lte: now } },
    distinct: ['tenant_id', 'organization_id'],
    select: { tenant_id: true, organization_id: true },
    orderBy: [{ tenant_id: 'asc' }, { organization_id: 'asc' }],
    take: INVITATION_EXPIRY_BATCH,
  });
}
