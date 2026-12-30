import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateUpgradeRequestDto,
  ReviewUpgradeRequestDto,
} from './dto/upgrade-request.dto';

/**
 * Plan-upgrade requests. A tenant admin raises a request (tenant_id +
 * requested_by ALWAYS from the JWT, never the body) and an owner reviews it
 * approve/reject. The owner review is scoped to requests inside the owner's
 * tenant so cross-tenant requests 404.
 */
@Injectable()
export class BillingUpgradeRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(
    userId: string,
    trustedTenantId?: string,
  ): Promise<string> {
    if (trustedTenantId !== undefined) {
      if (!trustedTenantId) {
        throw new ForbiddenException('User not associated with a tenant');
      }
      return trustedTenantId;
    }
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return u.tenant_id;
  }

  /**
   * Owner lists upgrade requests inside their own tenant (most-recent first).
   * plan_upgrade_requests has no Prisma relations to tenants / plan_templates,
   * so tenant + requested_template names are resolved in a second batched pass
   * and folded into the { tenant, requested_template } shape the owner Requests
   * tab expects.
   */
  async listForOwner(userId: string, trustedTenantId?: string) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    const rows = await this.prisma.plan_upgrade_requests.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 500,
    });

    const [tenants, templates] = await Promise.all([
      this.prisma.tenants.findMany({
        where: { id: { in: [...new Set(rows.map((r) => r.tenant_id))] } },
        select: { id: true, name: true },
        take: 1000,
      }),
      this.prisma.plan_templates.findMany({
        where: {
          id: {
            in: [
              ...new Set(
                rows
                  .map((r) => r.requested_template_id)
                  .filter((id): id is string => !!id),
              ),
            ],
          },
        },
        select: { id: true, name: true },
        take: 1000,
      }),
    ]);

    const tenantName = new Map(tenants.map((t) => [t.id, t.name]));
    const templateName = new Map(templates.map((t) => [t.id, t.name]));

    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      reason: r.reason,
      created_at: r.created_at,
      tenant: tenantName.has(r.tenant_id)
        ? { name: tenantName.get(r.tenant_id) as string }
        : null,
      requested_template:
        r.requested_template_id && templateName.has(r.requested_template_id)
          ? { name: templateName.get(r.requested_template_id) as string }
          : null,
    }));
  }

  /** Tenant raises a pending upgrade request for their own tenant. */
  async create(
    userId: string,
    dto: CreateUpgradeRequestDto,
    trustedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    // R91: idempotency BEFORE the create — a double-click / offline replay would
    // otherwise file a 2nd PENDING request for the same target plan that an
    // owner could approve twice. Dedup on the tenant-scoped natural key
    // (tenant + requested template + current plan) limited to pending. Tenant-
    // scoped because the Prisma DB role bypasses RLS. Return the prior row on hit.
    const requestKey = `${tenantId}:${dto.requested_template_id ?? ''}:${dto.current_plan_id ?? ''}`;
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`plan-upgrade:${requestKey}`}, 0))`,
        );
        const existing = await tx.plan_upgrade_requests.findFirst({
          where: {
            tenant_id: tenantId,
            status: 'pending',
            requested_template_id: dto.requested_template_id ?? null,
            current_plan_id: dto.current_plan_id ?? null,
          },
        });
        if (existing) return existing;
        return tx.plan_upgrade_requests.create({
          data: {
            tenant_id: tenantId,
            requested_by: userId,
            current_plan_id: dto.current_plan_id ?? null,
            requested_template_id: dto.requested_template_id ?? null,
            reason: dto.reason ?? null,
            status: 'pending',
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** Owner approves/rejects a pending request inside their tenant. */
  async review(
    userId: string,
    requestId: string,
    dto: ReviewUpgradeRequestDto,
    trustedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    const existing = await this.prisma.plan_upgrade_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Upgrade request not found');

    const status = dto.action === 'approve' ? 'approved' : 'rejected';
    // Compare-and-set: only a still-pending request may be reviewed. The
    // status='pending' guard makes review idempotent-safe against re-approve /
    // un-approve / resurrect races (a second reviewer, a double-click, an
    // offline replay). count===0 => already decided => 409, never a silent flip.
    const res = await this.prisma.plan_upgrade_requests.updateMany({
      where: { id: requestId, tenant_id: tenantId, status: 'pending' },
      data: {
        status,
        reviewed_by: userId,
        reviewed_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (res.count === 0) {
      throw new ConflictException('Upgrade request already reviewed');
    }
    return this.prisma.plan_upgrade_requests.findUnique({
      where: { id: requestId, tenant_id: tenantId },
    });
  }
}
