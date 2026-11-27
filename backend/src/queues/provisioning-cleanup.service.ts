import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

const CLEANUP_EVENT = 'provisioning_cleanup_required';
const BAN_DURATION = '876000h';
const MAX_BATCH = 100;

const CLEANUP_RESOURCES = [
  'student',
  'staff',
  'guardian',
  'public_user',
  'role',
  'profile',
] as const;

type CleanupResource = (typeof CLEANUP_RESOURCES)[number];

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

function authUserMissing(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
  };
  const message = typeof value.message === 'string' ? value.message : '';
  return (
    value.status === 404 ||
    value.code === 'user_not_found' ||
    message.toLowerCase().includes('user not found')
  );
}

function isCleanupResource(value: string): value is CleanupResource {
  return CLEANUP_RESOURCES.some((resource) => resource === value);
}

function parseCleanupMetadata(metadata: Prisma.JsonValue | null): {
  userId: string;
  resources: Set<CleanupResource>;
} {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new Error('Cleanup metadata is missing');
  }
  const raw = metadata;
  if (typeof raw.auth_user_id !== 'string' || !raw.auth_user_id) {
    throw new Error('Cleanup auth identity is missing');
  }
  if (!Array.isArray(raw.resources)) {
    throw new Error('Cleanup resource set is missing');
  }
  const resources = new Set<CleanupResource>();
  for (const resource of raw.resources) {
    if (typeof resource !== 'string' || !isCleanupResource(resource)) {
      throw new Error('Cleanup resource set is invalid');
    }
    resources.add(resource);
  }
  return { userId: raw.auth_user_id, resources };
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
    const supabase = this.supabaseService.getClient();
    await this.disableAuth(supabase, userId);
    await this.prisma.$transaction(async (tx) => {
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
    await this.deleteAuth(supabase, userId);
    await this.prisma.$transaction(async (tx) => {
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
