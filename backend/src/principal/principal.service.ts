import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Broadcast recipient counts surfaced on the principal broadcast page. */
export interface RecipientCounts {
  staff: number;
  students: number;
  parents: number;
}

/**
 * Broadcast recipient counts in the audience-bucket shape the portal compose
 * dialog consumes ({@link RecipientCounts} mapped to all/all_parents/all_staff/
 * all_students). `all` is the union of staff + students + parents.
 */
export interface BroadcastRecipientBuckets {
  all: number;
  all_parents: number;
  all_staff: number;
  all_students: number;
}

/** A single principal dashboard system alert. */
export interface SystemAlert {
  type: string;
  message: string;
  action?: string;
}

type SystemAlertRow = {
  body: string;
  link_url: string | null;
  metadata: unknown;
};

/** A HOD-role user with no active department assignment ("orphaned"). */
export interface OrphanedHod {
  user_id: string;
  full_name: string;
  email: string;
  employee_number?: string;
}

/**
 * Read-side service for the principal dashboard/broadcast/audit widgets. Tenant
 * id is always resolved from the JWT (passed in by the controller) — never from
 * request params/body. Queries hit real tenant-scoped tables.
 */
@Injectable()
export class PrincipalService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolves the caller's tenant: prefer the JWT claim, else profiles lookup. */
  async resolveTenantId(tenantId?: string, userId?: string): Promise<string> {
    if (tenantId) return tenantId;
    requireActorId(userId);
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return requireTenantId(profile?.tenant_id);
  }

  /** Recipient counts for broadcasts: staff, students, parents (by role). */
  async recipientCounts(tenantId: string): Promise<RecipientCounts> {
    if (!tenantId) return { staff: 0, students: 0, parents: 0 };
    const [staff, students, parents] = await Promise.all([
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.user_roles.count({
        where: { tenant_id: tenantId, role: { in: ['parent', 'guardian'] } },
      }),
    ]);
    return { staff, students, parents };
  }

  /**
   * Same counts as {@link recipientCounts}, mapped into the audience-bucket
   * shape consumed by the portal broadcast compose dialog. `all` is the union
   * of every recipient type so the "Everyone" group sizes correctly.
   */
  async broadcastRecipientCounts(
    tenantId: string,
  ): Promise<BroadcastRecipientBuckets> {
    const { staff, students, parents } = await this.recipientCounts(tenantId);
    return {
      all: staff + students + parents,
      all_parents: parents,
      all_staff: staff,
      all_students: students,
    };
  }

  /** System alerts are persisted as recipient-scoped `notifications`. */
  async systemAlerts(
    tenantId: string,
    recipientId: string,
  ): Promise<SystemAlert[]> {
    if (!tenantId || !recipientId) return [];
    const rows = await this.prisma.notifications.findMany({
      where: {
        tenant_id: tenantId,
        recipient_id: recipientId,
        type: 'system',
        read_at: null,
        deleted_at: null,
      },
      select: { body: true, link_url: true, metadata: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return rows.map((row: SystemAlertRow) => {
      const metadata =
        row.metadata &&
        typeof row.metadata === 'object' &&
        !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : {};
      const alertType = metadata.notification_type;
      return {
        type: typeof alertType === 'string' ? alertType : 'info',
        message: row.body,
        ...(row.link_url ? { action: row.link_url } : {}),
      };
    });
  }
}
