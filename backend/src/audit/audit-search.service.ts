import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';
import {
  auditSearchBinding,
  auditSearchKeysetPage,
} from './audit-search-keyset.helper';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from './audit-search.constants';
import {
  AUDIT_SEARCH_CONTROL_PLANE_OPERATION,
  GLOBAL_QUERY_CATALOGUE,
  GlobalQueryClass,
} from '../common/custody/global-query-catalogue';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { authorizedAuditSearchWhere } from './audit-search-denial.helper';

/** Who is searching, resolved server-side from the JWT and role rows. */
export interface AuditSearchCaller {
  /** Caller's tenant from the JWT. Null for a global platform operator. */
  tenantId: string | null;
  /** Acting user from the JWT; recorded on a denial fact (FR-013). */
  actorId?: string | null;
  /** Platform operator (LB-06-F09): control-plane facts only, across tenants. */
  operator: boolean;
  /** Organization ids the caller holds a role in (user_roles.organization_id). */
  organizationIds: string[];
}

/** The caller's search scope in audit_logs terms: school ids, not organization ids. */
export interface AuditSearchScope {
  tenantId: string | null;
  operator: boolean;
  /** schools.id values the caller may read (audit_logs.school_id is schools.id). */
  schoolIds: string[];
}

/**
 * Metadata only. `changes` (payload), ip_address, user_agent and error_message
 * are deliberately absent for every caller: a search reveals that an event
 * happened, never its content.
 */
export const AUDIT_SEARCH_SELECT = {
  id: true,
  tenant_id: true,
  school_id: true,
  user_id: true,
  action: true,
  resource_type: true,
  resource_id: true,
  status: true,
  created_at: true,
} satisfies Prisma.audit_logsSelect;

const logger = new Logger('AuditSearch');

/** Resolve the one school a school-administrator search may read. */
function resolveSchoolId(
  requested: string | undefined,
  held: string[],
): string {
  if (requested) {
    if (held.includes(requested)) return requested;
    // Logged without the requested id: a denial must not echo protected ids.
    logger.warn('Audit search denied: school outside caller scope');
    throw new ForbiddenException('Your role is not scoped to that school');
  }
  if (held.length === 1) return held[0];
  if (held.length === 0) {
    logger.warn('Audit search denied: no school-scoped role');
    throw new ForbiddenException(
      'No school-scoped role authorizes this audit search',
    );
  }
  throw new BadRequestException(
    'school_id is required when you hold roles in more than one school',
  );
}

/**
 * Build the authoritative predicate. Every branch sets tenant and, for school
 * administrators, school explicitly: Prisma runs as service_role and bypasses
 * RLS, so this where clause is the only isolation on this path.
 */
export function buildAuditSearchWhere(
  caller: AuditSearchScope,
  query: AuditSearchQueryDto,
): Prisma.audit_logsWhereInput {
  const where: Prisma.audit_logsWhereInput = {};

  if (caller.operator) {
    // FR-006: an unscoped (cross-tenant) query runs only as a registered
    // closed catalogue class; an unregistered one refuses.
    GLOBAL_QUERY_CATALOGUE.assertClassified(
      AUDIT_SEARCH_CONTROL_PLANE_OPERATION,
      GlobalQueryClass.CONTROL_PLANE,
    );
    const allowed: string[] = [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES];
    // An entity outside the allowlist matches nothing (empty IN list).
    where.resource_type = {
      in: query.entity_type
        ? allowed.filter((t) => t === query.entity_type)
        : allowed,
    };
    if (query.tenant_id) where.tenant_id = query.tenant_id;
  } else {
    if (!caller.tenantId) {
      throw new ForbiddenException('Tenant context is required');
    }
    where.tenant_id = caller.tenantId;
    // NULL school rows are never matched: they cannot be attributed to a school.
    where.school_id = resolveSchoolId(query.school_id, caller.schoolIds);
    if (query.entity_type) where.resource_type = query.entity_type;
  }

  if (query.actor_id) where.user_id = query.actor_id;
  if (query.action) where.action = query.action;
  if (query.entity_id) where.resource_id = query.entity_id;
  if (query.created_from || query.created_to) {
    where.created_at = {
      ...(query.created_from ? { gte: new Date(query.created_from) } : {}),
      ...(query.created_to ? { lt: new Date(query.created_to) } : {}),
    };
  }
  return where;
}

@Injectable()
export class AuditSearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Map the caller's organization ids to the school ids audit_logs stores.
   * schools.organization_id is UNIQUE (schema.prisma), so each organization
   * yields at most one school and `take` is bounded by the caller's roles.
   */
  async resolveScope(caller: AuditSearchCaller): Promise<AuditSearchScope> {
    if (caller.operator || !caller.tenantId || !caller.organizationIds.length) {
      return {
        tenantId: caller.tenantId,
        operator: caller.operator,
        schoolIds: [],
      };
    }
    const schools = await this.prisma.schools.findMany({
      where: {
        tenant_id: caller.tenantId,
        organization_id: { in: caller.organizationIds },
      },
      select: { id: true },
      take: caller.organizationIds.length,
    });
    return {
      tenantId: caller.tenantId,
      operator: false,
      schoolIds: schools.map((school) => school.id),
    };
  }

  async search(caller: AuditSearchCaller, query: AuditSearchQueryDto) {
    // The scope denial is audited (FR-013); the same scope then binds the cursor (G4.2).
    const { scope, where } = await authorizedAuditSearchWhere(
      this.audit,
      caller,
      async () => {
        const resolved = await this.resolveScope(caller);
        return {
          scope: resolved,
          where: buildAuditSearchWhere(resolved, query),
        };
      },
    );
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);
    const page = await auditSearchKeysetPage(this.prisma, {
      where,
      binding: auditSearchBinding(scope, where),
      after: query.after,
      limit,
      select: AUDIT_SEARCH_SELECT,
    });
    return {
      data: page.data.slice(0, limit),
      meta: {
        total: page.total,
        limit,
        hasMore: page.hasMore,
        pagination: 'LIVE_KEYSET' as const,
        nextCursor: page.nextCursor,
      },
    };
  }
}
