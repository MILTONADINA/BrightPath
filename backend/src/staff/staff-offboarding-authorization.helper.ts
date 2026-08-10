import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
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
  // The complete ceiling scan belongs inside offboardStaff's serializable
  // transaction so a concurrent protected-role grant cannot race this check.
  return offboardStaff(prisma, supabase, staff, tenantId, actorUserId);
}
