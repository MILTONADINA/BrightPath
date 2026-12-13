import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import {
  BUDGET_LOCKOUT_ACTION,
  BUDGET_LOCKOUT_RESOURCE,
} from '../common/session-custody/budget-lockout-event.helper';
import {
  SecurityLockoutEventDto,
  SecurityLockoutsPageDto,
  SecurityLockoutsQueryDto,
} from './dto/security-lockouts.dto';
import type { Prisma } from '@prisma/client';

function project(
  createdAt: Date,
  details: Prisma.JsonValue,
): SecurityLockoutEventDto[] {
  if (!details || typeof details !== 'object' || Array.isArray(details))
    return [];
  const route = details.route_class;
  const ceiling = details.ceiling;
  const window = details.window_seconds;
  if (route !== 'login' && route !== 'ceremony') return [];
  if (
    ceiling !== 'pair' &&
    ceiling !== 'address' &&
    ceiling !== 'ceiling' &&
    ceiling !== 'global'
  )
    return [];
  if (
    typeof window !== 'number' ||
    !Number.isSafeInteger(window) ||
    window <= 0
  )
    return [];
  return [
    {
      occurred_at: createdAt,
      route_class: route,
      ceiling,
      window_seconds: window,
    },
  ];
}

/** Read-only projection of the EXISTING writer; no new audit-fact writer. */
@Injectable()
export class SecurityLockoutsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    query: SecurityLockoutsQueryDto,
  ): Promise<SecurityLockoutsPageDto> {
    const tenant = requireTenantId(tenantId);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const page = Math.min(1000, Math.max(1, query.page ?? 1));
    const rows = await this.prisma.control_plane_audit_facts.findMany({
      where: {
        action: BUDGET_LOCKOUT_ACTION,
        resource_type: BUDGET_LOCKOUT_RESOURCE,
        details: { path: ['tenant_id'], equals: tenant },
      },
      select: { created_at: true, details: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit + 1,
    });
    return {
      data: rows
        .slice(0, limit)
        .flatMap((row) => project(row.created_at, row.details)),
      page,
      limit,
      has_more: rows.length > limit,
    };
  }
}
