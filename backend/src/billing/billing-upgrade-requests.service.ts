import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

  private async tenant(userId: string): Promise<string> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return u.tenant_id;
  }

  /** Tenant raises a pending upgrade request for their own tenant. */
  async create(userId: string, dto: CreateUpgradeRequestDto) {
    const tenantId = await this.tenant(userId);
    // R91: idempotency BEFORE the create — a double-click / offline replay would
    // otherwise file a 2nd PENDING request for the same target plan that an
    // owner could approve twice. Dedup on the tenant-scoped natural key
    // (tenant + requested template + current plan) limited to pending. Tenant-
    // scoped because the Prisma DB role bypasses RLS. Return the prior row on hit.
    const existing = await this.prisma.plan_upgrade_requests.findFirst({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        requested_template_id: dto.requested_template_id ?? null,
        current_plan_id: dto.current_plan_id ?? null,
      },
    });
    if (existing) return existing;
    return this.prisma.plan_upgrade_requests.create({
      data: {
        tenant_id: tenantId,
        requested_by: userId,
        current_plan_id: dto.current_plan_id ?? null,
        requested_template_id: dto.requested_template_id ?? null,
        reason: dto.reason ?? null,
        status: 'pending',
      },
    });
  }

  /** Owner approves/rejects a pending request inside their tenant. */
  async review(
    userId: string,
    requestId: string,
    dto: ReviewUpgradeRequestDto,
  ) {
    const tenantId = await this.tenant(userId);
    const existing = await this.prisma.plan_upgrade_requests.findFirst({
      where: { id: requestId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Upgrade request not found');

    const status = dto.action === 'approve' ? 'approved' : 'rejected';
    return this.prisma.plan_upgrade_requests.update({
      where: { id: requestId },
      data: {
        status,
        reviewed_by: userId,
        reviewed_at: new Date(),
        updated_at: new Date(),
      },
    });
  }
}
