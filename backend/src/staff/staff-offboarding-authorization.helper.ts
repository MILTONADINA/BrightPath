import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import { resolveInviterRoles } from '../onboarding/invitation-role-ceiling';
import { offboardStaff } from './staff-offboarding.helper';

/**
 * Apply the same hierarchy ceiling used by role mutation before removing every
 * tenant role attached to a staff identity. The target role lookup is tenant-
 * scoped because the backend Prisma connection bypasses RLS.
 */
export async function offboardStaffWithRoleCeiling(
  prisma: PrismaService,
  supabase: SupabaseClient,
  staff: { id: string; user_id: string | null },
  tenantId: string,
  actorUserId: string,
) {
  const actorRoles = await resolveInviterRoles(prisma, tenantId, actorUserId);

  if (staff.user_id) {
    // Grouping returns every distinct tenant role without a row cap; a target
    // can hold the same role in many organizations, which must not crowd a
    // more-privileged role out of an authorization sample.
    const targetRoles = await prisma.user_roles.groupBy({
      by: ['role'],
      where: { user_id: staff.user_id, tenant_id: tenantId },
    });
    for (const { role } of targetRoles) {
      assertActorCanMutateRole(actorRoles, role);
    }
  }

  return offboardStaff(prisma, supabase, staff, tenantId);
}
