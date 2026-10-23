import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { keysetPage, keysetWindow } from './dto/analytics-page-query.dto';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';

export interface ReportTemplateInput {
  name?: string;
  description?: string;
  report_type?: string;
  query_config?: Record<string, unknown>;
  visualization_config?: Record<string, unknown>;
  filters?: Record<string, unknown>;
  is_public?: boolean;
}

type Row = {
  id: string;
  tenant_id: string;
  name: string;
  type: string;
  settings: Prisma.JsonValue;
  is_active: boolean | null;
  created_by: string | null;
  created_at: Date | null;
  updated_at: Date | null;
};

/**
 * Saved report templates (report_templates). The Prisma model exposes
 * name/type/settings/is_active, so the portal's rich shape (description,
 * query/visualization config, filters, is_public) is packed into settings JSON.
 * No soft-delete column exists, so delete flips is_active=false.
 */
@Injectable()
export class ReportTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  private requireTenant(tenantId?: string): string {
    if (!tenantId) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return tenantId;
  }

  private present(row: Row) {
    const s = (row.settings ?? {}) as Record<string, unknown>;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      organization_id: null,
      name: row.name,
      description: (s.description as string | null) ?? null,
      report_type: row.type,
      query_config: s.query_config ?? null,
      visualization_config: s.visualization_config ?? null,
      filters: s.filters ?? null,
      is_public: (s.is_public as boolean) ?? false,
      created_by: row.created_by,
      created_at: row.created_at?.toISOString() ?? new Date().toISOString(),
      updated_at: row.updated_at?.toISOString() ?? new Date().toISOString(),
    };
  }

  private buildSettings(
    dto: ReportTemplateInput,
    prev: Record<string, unknown> = {},
  ): Record<string, unknown> {
    return {
      description: dto.description ?? prev.description ?? null,
      query_config: dto.query_config ?? prev.query_config ?? null,
      visualization_config:
        dto.visualization_config ?? prev.visualization_config ?? null,
      filters: dto.filters ?? prev.filters ?? null,
      is_public: dto.is_public ?? prev.is_public ?? false,
    };
  }

  async list(
    authenticatedTenantId?: string,
    query?: { limit?: number; after?: string },
  ) {
    const tenantId = this.requireTenant(authenticatedTenantId);
    const { limit, cursor, args } = keysetWindow(query);
    const where = { tenant_id: tenantId, is_active: true };
    // Tenant-only anchor: a template soft-deleted between pages is still a
    // valid position, so the walk resumes instead of failing with a 400.
    await assertScopedUuidPaginationAnchor(cursor, (id) =>
      this.prisma.report_templates.findFirst({
        where: { tenant_id: tenantId, id },
        select: { id: true },
      }),
    );
    const rows = await this.prisma.report_templates.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...args,
    });
    return keysetPage(
      rows.slice(0, limit).map((r) => this.present(r)),
      limit,
      rows[limit],
    );
  }

  async create(
    authenticatedTenantId: string | undefined,
    userId: string,
    dto: ReportTemplateInput,
  ) {
    const tenantId = this.requireTenant(authenticatedTenantId);
    const row = await this.prisma.report_templates.create({
      data: {
        tenant_id: tenantId,
        name: dto.name ?? 'Untitled report',
        type: dto.report_type ?? 'custom',
        settings: this.buildSettings(dto) as Prisma.InputJsonValue,
        is_active: true,
        created_by: userId,
      },
    });
    return this.present(row);
  }

  async update(
    authenticatedTenantId: string | undefined,
    id: string,
    dto: ReportTemplateInput,
  ) {
    const tenantId = this.requireTenant(authenticatedTenantId);
    const existing = await this.prisma.report_templates.findFirst({
      where: { id, tenant_id: tenantId, is_active: true },
    });
    if (!existing) {
      throw new NotFoundException('Report template not found');
    }
    const prev = (existing.settings ?? {}) as Record<string, unknown>;
    const updated = await this.prisma.report_templates.updateMany({
      where: { id, tenant_id: tenantId, is_active: true },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.report_type !== undefined ? { type: dto.report_type } : {}),
        settings: this.buildSettings(dto, prev) as Prisma.InputJsonValue,
        updated_at: new Date(),
      },
    });
    if (updated.count !== 1) {
      throw new NotFoundException('Report template not found');
    }
    const row = await this.prisma.report_templates.findFirst({
      where: { id, tenant_id: tenantId, is_active: true },
    });
    if (!row) throw new NotFoundException('Report template not found');
    return this.present(row);
  }

  async remove(authenticatedTenantId: string | undefined, id: string) {
    const tenantId = this.requireTenant(authenticatedTenantId);
    const existing = await this.prisma.report_templates.findFirst({
      where: { id, tenant_id: tenantId, is_active: true },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Report template not found');
    }
    const removed = await this.prisma.report_templates.updateMany({
      where: { id, tenant_id: tenantId, is_active: true },
      data: { is_active: false, updated_at: new Date() },
    });
    if (removed.count !== 1) {
      throw new NotFoundException('Report template not found');
    }
    return { success: true };
  }
}
