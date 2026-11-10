import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import {
  BackendProvisioningSaga,
  inviteProvisionedIdentity,
  ProvisionedAuthIdentity,
  ProvisioningInviteNotEffected,
} from '../common/provisioning-saga.helper';
import { releaseStaffSeatHoldNotEffected } from './staff-seat-hold.helper';

/**
 * feature-36 FR-002: send the staff invite while its seat unit is HELD. The
 * unit is released only when the invite failed with a proof that it did not
 * take effect (ProvisioningInviteNotEffected: the durable `failed` saga stage
 * with the auth user confirmed absent). Any other failure, including an
 * unproven write or an ambiguous delivery, leaves the unit HELD.
 */
export async function inviteStaffIdentityWithHold(
  prisma: PrismaService,
  supabase: SupabaseClient,
  saga: BackendProvisioningSaga,
  data: Record<string, unknown>,
  tenantId: string,
  seatHoldId: string,
): Promise<ProvisionedAuthIdentity> {
  try {
    return await inviteProvisionedIdentity(prisma, supabase, saga, data);
  } catch (error) {
    if (error instanceof ProvisioningInviteNotEffected) {
      await releaseStaffSeatHoldNotEffected(prisma, tenantId, seatHoldId);
    }
    throw error;
  }
}
