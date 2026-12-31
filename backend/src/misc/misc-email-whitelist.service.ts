import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmailWhitelistDto } from './dto/misc-admin.dto';
import { EmailWhitelistQueryDto } from './dto/misc-admin.dto';
import { APP_ROLES } from '../auth/app-roles';
import {
  assertTenantWideOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import {
  deactivateEmailWhitelistLogicalRecord,
  writeEmailWhitelistLogicalRecord,
} from './misc-email-whitelist-write.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * Pre-approved institutional emails (email_whitelist). The Prisma model stores
 * email_pattern + description + is_active (no soft-delete column), so the
 * portal's user_type/first_name/last_name/expires_at are serialised into the
 * description JSON and "delete" flips is_active=false.
 */
@Injectable()
export class MiscEmailWhitelistService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  private async resolveTenantWideMutationTenant(
    userId: string,
  ): Promise<string> {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      [APP_ROLES.ADMIN, APP_ROLES.PRINCIPAL, APP_ROLES.OWNER],
    );
    assertTenantWideOrganizationScope(
      scope,
      'Tenant-wide authority is required to change the shared email whitelist',
    );
    return tenantId;
  }

  private serialiseMeta(dto: CreateEmailWhitelistDto): string {
    return JSON.stringify({
      user_type: dto.user_type ?? null,
      first_name: dto.first_name ?? null,
      last_name: dto.last_name ?? null,
      expires_at: dto.expires_at ?? null,
    });
  }

  private present(row: {
    id: string;
    tenant_id: string;
    email_pattern: string;
    description: string | null;
    is_active: boolean | null;
    created_at: Date | null;
  }) {
    let meta: Record<string, unknown> = {};
    try {
      meta = row.description
        ? (JSON.parse(row.description) as Record<string, unknown>)
        : {};
    } catch {
      meta = {};
    }
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      email: row.email_pattern,
      user_type: (meta.user_type as string) ?? '',
      first_name: (meta.first_name as string) ?? '',
      last_name: (meta.last_name as string) ?? '',
      used: false,
      used_at: null,
      expires_at: (meta.expires_at as string) ?? null,
      is_active: row.is_active ?? true,
      created_at: row.created_at?.toISOString() ?? new Date().toISOString(),
    };
  }

  async list(userId: string, query: EmailWhitelistQueryDto = {}) {
    const tenantId = await this.resolveTenant(userId);
    const limit = query.limit ?? 25;
    const where = { tenant_id: tenantId, is_active: true };
    const [total, pageRows] = await Promise.all([
      this.prisma.email_whitelist.count({ where }),
      this.prisma.email_whitelist.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...callerCursorArgs(query.after),
        take: limit + 1,
      }),
    ]);
    const hasMore = pageRows.length > limit;
    const rows = hasMore ? pageRows.slice(0, limit) : pageRows;
    return {
      data: rows.map((row) => this.present(row)),
      meta: {
        total,
        hasMore,
        nextCursor: hasMore ? (rows.at(-1)?.id ?? null) : null,
      },
    };
  }

  async create(userId: string, dto: CreateEmailWhitelistDto) {
    const tenantId = await this.resolveTenantWideMutationTenant(userId);
    const row = await writeEmailWhitelistLogicalRecord(
      this.prisma,
      tenantId,
      dto.email,
      this.serialiseMeta(dto),
    );
    return this.present(row);
  }

  async remove(userId: string, id: string) {
    const tenantId = await this.resolveTenantWideMutationTenant(userId);
    await deactivateEmailWhitelistLogicalRecord(this.prisma, tenantId, id);
    return { success: true };
  }
}
