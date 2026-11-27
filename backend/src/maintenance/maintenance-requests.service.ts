import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMaintenanceRequestDto,
  UpdateMaintenanceRequestDto,
  ListRequestsQueryDto,
} from './dto/maintenance.dto';
import { updateMaintenanceRequestGuarded } from './maintenance-request-update.helper';
import {
  assertPatchDoesNotComplete,
  completeWorkOrderAtomic,
} from './maintenance-completion.helper';
import {
  MAINTENANCE_MANAGE_ROLES,
  MAINTENANCE_REPORT_ROLES,
  maintenanceScopeWhere,
  resolveMaintenanceActor,
  resolveMaintenanceOrganizationId,
} from './maintenance-scope.helper';
import {
  computeMaintenanceStats,
  type MaintenanceStats,
} from './maintenance-stats.helper';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { resolveMaintenanceAssetId } from './maintenance-asset-binding.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

export type { MaintenanceStats } from './maintenance-stats.helper';

/**
 * Maintenance work-orders (portal MaintenanceRequest). Tenant is resolved from
 * the caller's profile — never trusted from the client — and every query is
 * tenant-scoped. When the caller has no tenant yet the reads return honest
 * empty/zero rather than leaking cross-tenant rows.
 */
@Injectable()
export class MaintenanceRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  private actor(userId: string, roles: readonly string[]) {
    return resolveMaintenanceActor(this.prisma, userId, roles);
  }

  async stats(userId: string): Promise<MaintenanceStats> {
    const ctx = await this.actor(userId, MAINTENANCE_MANAGE_ROLES);
    if (!ctx) {
      return { pending: 0, inProgress: 0, completedThisMonth: 0, urgent: 0 };
    }
    return computeMaintenanceStats(
      this.prisma,
      ctx.tenantId,
      maintenanceScopeWhere(ctx),
    );
  }

  async list(userId: string, queryOrLimit: ListRequestsQueryDto | number = {}) {
    const query =
      typeof queryOrLimit === 'number' ? { limit: queryOrLimit } : queryOrLimit;
    const ctx = await this.actor(userId, MAINTENANCE_MANAGE_ROLES);
    const limit = Math.min(Math.max(query.limit ?? 30, 1), 100);
    if (!ctx) return toCursorPage([], limit, 0);
    const where = maintenanceScopeWhere(ctx);
    const [rows, total] = await Promise.all([
      this.prisma.maintenance_requests.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.maintenance_requests.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
  }

  async findOne(userId: string, id: string) {
    const ctx = await this.actor(userId, MAINTENANCE_MANAGE_ROLES);
    const row = ctx
      ? await this.prisma.maintenance_requests.findFirst({
          where: { id, ...maintenanceScopeWhere(ctx) },
        })
      : null;
    if (!row) throw new NotFoundException('Maintenance request not found');
    return row;
  }

  async create(userId: string, dto: CreateMaintenanceRequestDto) {
    const ctx = await this.actor(userId, MAINTENANCE_REPORT_ROLES);
    if (!ctx) throw new NotFoundException('No tenant for user');
    const organizationId = await resolveMaintenanceOrganizationId(
      this.prisma,
      ctx,
      dto.organization_id,
    );
    // FR-006: an asset is bound only inside the work order's school leaf.
    const assetId = await resolveMaintenanceAssetId(
      this.prisma,
      ctx.tenantId,
      organizationId,
      dto.asset_id,
    );
    return this.prisma.maintenance_requests.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        asset_id: assetId,
        title: dto.title,
        description: dto.description ?? null,
        category: dto.category,
        priority: dto.priority,
        location: dto.location ?? null,
        reported_by: userId,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateMaintenanceRequestDto) {
    // FR-006: completion is only through the inspected completion endpoint.
    assertPatchDoesNotComplete(dto);
    // Re-assert tenant ownership of the request before mutating.
    const ctx = await this.actor(userId, MAINTENANCE_MANAGE_ROLES);
    if (!ctx) throw new NotFoundException('Maintenance request not found');
    const tenantId = ctx.tenantId;
    const existing = await this.findOne(userId, id);

    // Terminal state-machine guard: `completed`/`cancelled` are terminal. A bare
    // update writing `status: dto.status` would let a completed/cancelled request
    // be reopened to pending/in_progress — resurrecting it into the pending/overdue
    // dashboards while completed_at stays stamped. Refuse a STATUS change off a
    // terminal row; benign non-status field edits are still allowed.
    if (
      dto.status !== undefined &&
      dto.status !== existing.status &&
      (existing.status === 'completed' || existing.status === 'cancelled')
    ) {
      throw new BadRequestException(
        `Maintenance request is ${existing.status} and its status cannot be changed`,
      );
    }
    // A caller-supplied assignee (profiles.id) must belong to the caller's
    // tenant — the column has no FK/RLS at the Prisma (service-role) layer, so a
    // foreign-tenant profile id would otherwise persist on this tenant's row.
    if (dto.assigned_to) {
      const assignee = await this.prisma.profiles.findFirst({
        where: { id: dto.assigned_to, tenant_id: tenantId },
        select: { id: true },
      });
      if (!assignee) {
        throw new BadRequestException('Assignee not found in tenant');
      }
    }

    return updateMaintenanceRequestGuarded(
      this.prisma,
      id,
      tenantId,
      existing.organization_id,
      existing.status,
      dto,
    );
  }

  /** FR-006: complete a work order only from an inspected completion record. */
  async complete(userId: string, id: string, dto: CompleteWorkOrderDto) {
    const ctx = await this.actor(userId, MAINTENANCE_MANAGE_ROLES);
    if (!ctx) throw new NotFoundException('Maintenance request not found');
    return completeWorkOrderAtomic(this.prisma, ctx, id, userId, dto);
  }
}
