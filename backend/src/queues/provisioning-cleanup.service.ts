import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';
import { assertDurableCreationProof } from './provisioning-identity-ownership.helper';
import { assertProvisioningCleanupCustody } from './provisioning-attempt-cleanup.helper';
import {
  authUserMissing,
  parseCleanupMetadata,
} from './provisioning-cleanup-metadata.helper';
import {
  assertProvisioningCleanupClaim,
  claimProvisioningCleanup,
} from '../common/provisioning-custody-fence.helper';

const CLEANUP_EVENT = 'provisioning_cleanup_required';
const BAN_DURATION = '876000h';
const MAX_BATCH = 100;

interface CleanupEvent {
  id: string;
  tenant_id: string;
  metadata: Prisma.JsonValue | null;
}

export interface ProvisioningCleanupResult {
  repaired: number;
  failed: number;
  remaining: number;
}

/** Repairs durable edge-provisioning cleanup records from the existing cron. */
@Injectable()
export class ProvisioningCleanupService {
  private readonly logger = new Logger(ProvisioningCleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseService: SupabaseService,
  ) {}

  async repairPending(limit = 50): Promise<ProvisioningCleanupResult> {
    const take = Math.min(Math.max(Math.trunc(limit), 1), MAX_BATCH);
    const events = await this.prisma.security_audit_events.findMany({
      where: { event_type: CLEANUP_EVENT, resolved: false },
      select: { id: true, tenant_id: true, metadata: true },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take,
    });
    let repaired = 0;
    let failed = 0;
    for (const event of events) {
      try {
        await this.repairOne(event);
        repaired++;
      } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Provisioning cleanup ${event.id} failed: ${message}`,
        );
      }
    }
    const remaining = await this.prisma.security_audit_events.count({
      where: { event_type: CLEANUP_EVENT, resolved: false },
    });
    return { repaired, failed, remaining };
  }

  private async repairOne(event: CleanupEvent): Promise<void> {
    const { userId, resources } = parseCleanupMetadata(event.metadata);
    assertDurableCreationProof(
      event.metadata as Prisma.JsonObject,
      event.id,
      userId,
    );
    await assertProvisioningCleanupCustody(this.prisma, event.metadata, userId);
    const claim = await claimProvisioningCleanup(
      this.prisma,
      event.id,
      event.tenant_id,
      userId,
      event.metadata,
    );
    const supabase = this.supabaseService.getClient();
    await assertProvisioningCleanupClaim(this.prisma, claim);
    await this.disableAuth(supabase, userId);
    await this.prisma.$transaction(async (tx) => {
      await assertProvisioningCleanupClaim(tx, claim);
      if (resources.has('student')) {
        await tx.students.deleteMany({
          where: { profile_id: userId, tenant_id: event.tenant_id },
        });
      }
      if (resources.has('staff')) {
        await tx.staff.deleteMany({
          where: {
            tenant_id: event.tenant_id,
            OR: [{ user_id: userId }, { profile_id: userId }],
          },
        });
      }
      if (resources.has('guardian')) {
        await tx.guardians.deleteMany({
          where: { user_id: userId, tenant_id: event.tenant_id },
        });
      }
    });
    await assertProvisioningCleanupClaim(this.prisma, claim);
    await this.deleteAuth(supabase, userId);
    await this.prisma.$transaction(async (tx) => {
      await assertProvisioningCleanupClaim(tx, claim);
      if (resources.has('public_user')) {
        await tx.public_users.deleteMany({
          where: { id: userId, tenant_id: event.tenant_id },
        });
      }
      if (resources.has('role')) {
        await tx.user_roles.deleteMany({
          where: { user_id: userId, tenant_id: event.tenant_id },
        });
        await bumpPrincipalAuthority(tx, {
          tenantId: event.tenant_id,
          principalId: userId,
          reason: 'ROLE',
          actorUserId: null,
        });
      }
      if (resources.has('profile')) {
        await tx.profiles.deleteMany({
          where: { id: userId, tenant_id: event.tenant_id },
        });
      }
      const resolved = await tx.security_audit_events.updateMany({
        where: {
          id: event.id,
          tenant_id: event.tenant_id,
          event_type: CLEANUP_EVENT,
          resolved: false,
        },
        data: {
          resolved: true,
          resolved_at: new Date(),
          updated_at: new Date(),
        },
      });
      if (resolved.count !== 1)
        throw new Error('Cleanup receipt was not resolved');
    });
  }

  private async disableAuth(client: SupabaseClient, userId: string) {
    const { error } = await client.auth.admin.updateUserById(userId, {
      ban_duration: BAN_DURATION,
    });
    if (error && !authUserMissing(error)) throw error;
  }

  private async deleteAuth(client: SupabaseClient, userId: string) {
    const { error } = await client.auth.admin.deleteUser(userId);
    if (error && !authUserMissing(error)) throw error;
  }
}
