import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';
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
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

export interface MaintenanceStats {
  pending: number;
  inProgress: number;
  completedThisMonth: number;
  urgent: number;
}

/**
 * Maintenance work-orders (portal MaintenanceRequest). Tenant is resolved from
 * the caller's profile — never trusted from the client — and every query is
 * tenant-scoped. When the caller has no tenant yet the reads return honest
 * empty/zero rather than leaking cross-tenant rows.
 */
@Injectable()
export class MaintenanceRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async stats(userId: string): Promise<MaintenanceStats> {
    const empty: MaintenanceStats = {
      pending: 0,
      inProgress: 0,
      completedThisMonth: 0,
      urgent: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;

    // TENANT-LOCAL month boundary — a server-UTC month start would exclude
    // completions in the first hours of the tenant-local month for east-of-UTC
    // tenants (undercounting completedThisMonth). completed_at is a UTC instant,
    // so resolve the UTC moment of the tenant-local 1st-of-month. (noon-UTC on
    // the 1st is safely within the local 1st for the platform's tz range.)
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const localMonth = new Intl.DateTimeFormat('en-CA', { timeZone: tz })
      .format(new Date())
      .slice(0, 7); // YYYY-MM
    const monthStart = tenantDayStartUtc(
      tz,
      new Date(`${localMonth}-01T12:00:00Z`),
    );
    const [pending, inProgress, completedThisMonth, urgent] = await Promise.all(
      [
        this.prisma.maintenance_requests.count({
          where: { tenant_id: tenantId, status: 'pending' },
        }),
        this.prisma.maintenance_requests.count({
          where: { tenant_id: tenantId, status: 'in_progress' },
        }),
        this.prisma.maintenance_requests.count({
          where: {
            tenant_id: tenantId,
            status: 'completed',
            completed_at: { gte: monthStart },
          },
        }),
        this.prisma.maintenance_requests.count({
          where: {
            tenant_id: tenantId,
            priority: 'urgent',
            status: { notIn: ['completed', 'cancelled'] },
          },
        }),
      ],
    );
    return { pending, inProgress, completedThisMonth, urgent };
  }

  async list(userId: string, queryOrLimit: ListRequestsQueryDto | number = {}) {
    const query =
      typeof queryOrLimit === 'number' ? { limit: queryOrLimit } : queryOrLimit;
    const tenantId = await this.tenant(userId);
    const limit = Math.min(Math.max(query.limit ?? 30, 1), 100);
    if (!tenantId) return toCursorPage([], limit, 0);
    const where = { tenant_id: tenantId };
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
    const tenantId = await this.tenant(userId);
    const row = tenantId
      ? await this.prisma.maintenance_requests.findFirst({
          where: { id, tenant_id: tenantId },
        })
      : null;
    if (!row) throw new NotFoundException('Maintenance request not found');
    return row;
  }

  async create(userId: string, dto: CreateMaintenanceRequestDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    return this.prisma.maintenance_requests.create({
      data: {
        tenant_id: tenantId,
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
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Maintenance request not found');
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
      existing.status,
      dto,
    );
  }

  /** FR-006: complete a work order only from an inspected completion record. */
  async complete(userId: string, id: string, dto: CompleteWorkOrderDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Maintenance request not found');
    return completeWorkOrderAtomic(this.prisma, tenantId, id, userId, dto);
  }
}
