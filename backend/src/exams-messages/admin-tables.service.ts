import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AdminTablesQueryDto } from './dto/admin-tables-query.dto';

export interface AdminTableResponse {
  rows: Record<string, unknown>[];
  total: number;
}

/**
 * Minimal Prisma delegate surface the browser needs: a tenant-scoped findMany
 * and count. Every whitelisted table exposes exactly this shape.
 */
interface TableDelegate {
  findMany(args: {
    where: { tenant_id: string };
    skip: number;
    take: number;
    orderBy: Array<Record<string, 'asc' | 'desc'>>;
  }): Promise<Record<string, unknown>[]>;
  count(args: { where: { tenant_id: string } }): Promise<number>;
}

/**
 * The `tenants` table has no `tenant_id` column (a tenant *is* the tenant). Its
 * own primary key is `id`, so we isolate by `id === <caller's tenant>`: an admin
 * sees exactly their own tenant row. Modelled with a narrow delegate keyed on
 * `id` rather than `tenant_id`.
 */
interface SelfScopedDelegate {
  findMany(args: {
    where: { id: string };
    skip: number;
    take: number;
    orderBy: Array<Record<string, 'asc' | 'desc'>>;
  }): Promise<Record<string, unknown>[]>;
  count(args: { where: { id: string } }): Promise<number>;
}

/**
 * AdminTablesService — generic, tenant-scoped, paginated reader for the admin
 * database browser (GET /admin/tables/:table). Tables are whitelisted to avoid
 * exposing non-tenant-scoped or sensitive data, and every query is filtered by
 * the caller's tenant_id (resolved from the JWT, never the request).
 */
@Injectable()
export class AdminTablesService {
  /**
   * Whitelist of tenant-scoped tables → their Prisma delegate. Only tables that
   * carry a `tenant_id` column are listed, so every query stays tenant-isolated.
   * The delegates are referenced through a narrow interface, avoiding `any`.
   */
  private readonly tables: Record<string, TableDelegate>;

  /**
   * Self-scoped browsable tables: tables WITHOUT a `tenant_id` column whose own
   * primary key identifies the tenant. The caller only ever sees their own row,
   * preserving tenant isolation.
   */
  private readonly selfScopedTables: Record<string, SelfScopedDelegate>;

  constructor(private readonly prisma: PrismaService) {
    this.tables = {
      students: prisma.students,
      staff: prisma.staff,
      profiles: prisma.profiles,
      subjects: prisma.subjects,
      classes: prisma.classes,
      attendance: prisma.attendance,
      grades: prisma.grades,
      exam_sessions: prisma.exam_sessions,
      exam_timetable_entries: prisma.exam_timetable_entries,
      // Tables the portal DatabaseBrowser lists but the backend never registered
      // → they 400'd as "not browsable". All tenant_id-scoped with created_at.
      subscription_invoices: prisma.subscription_invoices,
      plan_instances: prisma.plan_instances,
      audit_logs: prisma.audit_logs,
      announcements: prisma.announcements,
    };
    this.selfScopedTables = {
      tenants: prisma.tenants,
    };
  }

  private async resolveTenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Columns every whitelisted/self-scoped table is guaranteed to expose. The
   * sort column is allowlisted against this set so an unknown column produced a
   * clean 400 here (R13-04) instead of being passed verbatim as a Prisma
   * `orderBy` key, which throws an unhandled 500 leaking internal field detail.
   */
  private static readonly SORTABLE_COLUMNS: ReadonlySet<string> = new Set([
    'id',
    'created_at',
    'updated_at',
  ]);

  private parseSort(sort?: string): Array<Record<string, 'asc' | 'desc'>> {
    // Always end in a unique `id` tiebreaker so offset pagination is stable
    // (a bare created_at/updated_at sort duplicates/skips rows across pages).
    const [column, dir] = (sort ?? 'created_at:desc').split(':');
    if (!column) return [{ created_at: 'desc' }, { id: 'asc' }];
    if (!AdminTablesService.SORTABLE_COLUMNS.has(column)) {
      throw new BadRequestException(
        `Sort column "${column}" is not sortable. Allowed: ${[
          ...AdminTablesService.SORTABLE_COLUMNS,
        ].join(', ')}`,
      );
    }
    const primary = { [column]: dir === 'asc' ? 'asc' : 'desc' } as Record<
      string,
      'asc' | 'desc'
    >;
    return column === 'id' ? [primary] : [primary, { id: 'asc' }];
  }

  async getTable(
    userId: string,
    table: string,
    query: AdminTablesQueryDto,
  ): Promise<AdminTableResponse> {
    const delegate = this.tables[table];
    const selfScoped = this.selfScopedTables[table];
    if (!delegate && !selfScoped) {
      throw new BadRequestException(`Table "${table}" is not browsable`);
    }

    const tenantId = await this.resolveTenant(userId);
    if (!tenantId) return { rows: [], total: 0 };

    // `page` is 0-indexed (matches the data-grid caller): offset = page*pageSize.
    const page = query.page ?? 0;
    const pageSize = query.pageSize ?? 25;
    const skip = page * pageSize;
    const orderBy = this.parseSort(query.sort);

    if (selfScoped) {
      const where = { id: tenantId };
      const [rows, total] = await Promise.all([
        selfScoped.findMany({ where, skip, take: pageSize, orderBy }),
        selfScoped.count({ where }),
      ]);
      return { rows, total };
    }

    const where = { tenant_id: tenantId };
    const [rows, total] = await Promise.all([
      delegate.findMany({ where, skip, take: pageSize, orderBy }),
      delegate.count({ where }),
    ]);

    return { rows, total };
  }
}
