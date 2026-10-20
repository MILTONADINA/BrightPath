import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import {
  assertResourceManageable,
  assertResourceReadable,
  resolveManageableResource,
  buildResourceListWhere,
} from './library-resource-access.helper';
import { libraryPageArgs, toLibraryPage } from './library-page.helper';
import {
  CreateSharedResourceDto,
  GrantResourcePermissionDto,
  ListSharedResourcesQueryDto,
  LogResourceUsageDto,
} from './dto/library-resources.dto';

/**
 * LibraryResourcesService — shared-resource publish / permission / usage ops.
 * Tenant is ALWAYS resolved from the caller's JWT, never from the body.
 */
@Injectable()
export class LibraryResourcesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant from their user id (req.user.sub). */
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  /**
   * List the shared resources in the caller's tenant that the caller may
   * actually READ. Publication state and resource_permissions grants are
   * enforced server-side by buildResourceListWhere — previously this filtered
   * on tenancy alone, handing every tenant draft (and its content JSON) to any
   * teacher and leaving every issued grant inert.
   */
  async list(userId: string, query: ListSharedResourcesQueryDto) {
    const tenantId = await this.resolveTenantId(userId);
    const where = await buildResourceListWhere(this.prisma, {
      tenantId,
      userId,
      now: new Date(),
      resourceType: query.resource_type,
    });
    const { skip, take } = libraryPageArgs(query);
    const rows = await this.prisma.shared_resources.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip,
      take,
    });
    // Numbered pages with an authoritative hasMore: a tenant with more than
    // one page of resources is never silently truncated.
    return toLibraryPage(rows, query);
  }

  /** Create a shared resource owned by the caller's tenant. */
  async create(dto: CreateSharedResourceDto, userId: string) {
    const tenantId = await this.resolveTenantId(userId);
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      dto.organization_id,
      userId,
      ['admin', 'principal', 'owner', 'hod', 'teacher'],
    );

    // shared_resources has no tags/file_paths columns; fold them into content
    // JSON so the list mapping can read them back (matches the client shape).
    const content = {
      ...(dto.content ?? {}),
      tags: dto.tags ?? [],
      file_paths: dto.file_paths ?? [],
    };

    return this.prisma.shared_resources.create({
      data: {
        tenant_id: tenantId,
        school_id: dto.organization_id ?? null,
        organization_id: dto.organization_id ?? null,
        resource_type: dto.resource_type ?? null,
        title: dto.title,
        description: dto.description ?? null,
        content,
        is_published: dto.is_published ?? false,
        published_at: dto.is_published ? new Date() : null,
        created_by: userId,
      },
    });
  }

  /** Flip is_published=true + stamp published_at for a shared resource. */
  async publish(resourceId: string, userId: string) {
    const tenantId = await this.resolveTenantId(userId);
    // Publishing makes a draft readable by the whole tenant, so tenancy alone
    // is not authorization — only the creator or a library manager may do it.
    const resource = await resolveManageableResource(this.prisma, {
      resourceId,
      tenantId,
      userId,
    });

    // The write repeats the tenant and school the authorization just proved.
    return this.prisma.shared_resources.update({
      where: {
        id: resourceId,
        tenant_id: tenantId,
        organization_id: resource.organization_id,
      },
      data: {
        is_published: true,
        published_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  /** Grant a tenant/user an access level on a shared resource. */
  async grantPermission(dto: GrantResourcePermissionDto, userId: string) {
    const tenantId = await this.resolveTenantId(userId);
    // A grant IS read access. Gating this on tenancy alone let any teacher mint
    // themselves access to a colleague's draft, and let a view-grantee re-grant
    // at a higher level — the read predicate bypassing itself.
    await assertResourceManageable(this.prisma, {
      resourceId: dto.resource_id,
      tenantId,
      userId,
    });

    const expiresAt = dto.expires_at ? new Date(dto.expires_at) : null;

    // R85 idempotency: a re-grant of the same (tenant, resource, permission,
    // user) natural key must not mint a duplicate row. Refresh expires_at on the
    // prior grant and return it (idempotent upsert).
    const existing = await this.prisma.resource_permissions.findFirst({
      where: {
        tenant_id: tenantId,
        resource_type: 'shared_resource',
        resource_id: dto.resource_id,
        permission: dto.access_level,
        user_id: dto.user_id ?? null,
      },
    });
    if (existing) {
      return this.prisma.resource_permissions.update({
        where: { id: existing.id, tenant_id: tenantId },
        data: { expires_at: expiresAt },
      });
    }

    return this.prisma.resource_permissions.create({
      data: {
        tenant_id: tenantId,
        resource_type: 'shared_resource',
        resource_id: dto.resource_id,
        permission: dto.access_level,
        user_id: dto.user_id ?? null,
        granted_by: userId,
        expires_at: expiresAt,
      },
    });
  }

  /**
   * Append a usage/telemetry log row for a shared resource access.
   * Gated by the SAME read predicate as list(): a caller who cannot read the
   * resource (unpublished, not theirs, no grant, not a library manager) gets
   * the same 404 as an out-of-tenant id — tenancy alone is not access, and
   * STUDENT reaches this route.
   */
  async logUsage(resourceId: string, dto: LogResourceUsageDto, userId: string) {
    const tenantId = await this.resolveTenantId(userId);
    await assertResourceReadable(this.prisma, {
      resourceId,
      tenantId,
      userId,
      now: new Date(),
    });

    return this.prisma.resource_usage_logs.create({
      data: {
        tenant_id: tenantId,
        resource_id: resourceId,
        user_id: userId,
        action: dto.action ?? null,
        metadata: dto.metadata ? (dto.metadata as object) : undefined,
      },
    });
  }
}
