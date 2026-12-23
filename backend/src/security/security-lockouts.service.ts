import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';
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

/**
 * Read-only projection of the EXISTING writer; no new audit-fact writer.
 *
 * LIVE_KEYSET (API_DESIGN_SPEC §1, INV-VERIFY-203): order is
 * (created_at desc, id desc) with the unique id as tiebreaker, and the next
 * page seeks from the last RAW row read (a malformed fact projects to nothing
 * but still advances the cursor). The cursor is bound to this endpoint and the
 * caller tenant, and every page re-applies the tenant predicate because the
 * global control_plane_audit_facts table is read past RLS. The table is
 * append-only (trigger control_plane_audit_facts_append_only), so the seek row
 * a cursor names always still exists.
 */
@Injectable()
export class SecurityLockoutsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    query: SecurityLockoutsQueryDto,
  ): Promise<SecurityLockoutsPageDto> {
    const tenant = requireTenantId(tenantId);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const binding = {
      endpoint: 'GET /security/lockouts',
      keyKind: 'id' as const,
      filter: {},
      tenantId: tenant,
      schoolIds: null,
    };
    const after = decodeListCursorId(query.cursor, binding);
    const rows = await this.prisma.control_plane_audit_facts.findMany({
      where: {
        action: BUDGET_LOCKOUT_ACTION,
        resource_type: BUDGET_LOCKOUT_RESOURCE,
        details: { path: ['tenant_id'], equals: tenant },
      },
      select: { id: true, created_at: true, details: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(after !== undefined ? { cursor: { id: after }, skip: 1 } : {}),
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    return {
      data: page.flatMap((row) => project(row.created_at, row.details)),
      pagination: 'LIVE_KEYSET',
      next_cursor: hasMore
        ? encodeListCursor(page[page.length - 1].id, binding)
        : null,
      page: 1,
      limit,
      has_more: hasMore,
    };
  }
}
