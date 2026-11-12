import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';
import {
  OfflinePackRow,
  OfflinePackView,
  toOfflinePackView,
} from './offline-packs-view.helper';
import {
  OFFLINE_PACK_LIST_LIMIT,
  attachOfflinePackRelations,
  resolveOfflinePackOrganization,
} from './offline-packs-scope.helper';
import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
  projectOfflinePackManifest,
  stampOfflinePackManifest,
} from './offline-recovery-issuance.helper';
import type { OfflineRecoveryIssuance } from './offline-recovery-issuance.helper';

export type { OfflinePackView } from './offline-packs-view.helper';

/**
 * offline_packs / offline_pack_downloads / pwa_installations are NOT
 * Prisma-modeled, so access goes through parameterised raw SQL. Every pack
 * statement carries the explicit tenant AND leaf-school (organization_id)
 * predicates because the backend bypasses RLS (feature 28 Data Ownership).
 *
 * Feature 28 FR-001 / FR-003: each pack operation first asserts profile
 * admission (RELEASE.OPERATION.DISABLED before any domain read), packs are
 * profile-stamped at issuance, stale or unstamped packs are never listed and
 * refuse download, and manifests list only admitted operations.
 */
@Injectable()
export class OfflinePacksService {
  private readonly issuance: OfflineRecoveryIssuance;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(OFFLINE_RECOVERY_ISSUANCE)
    issuance?: OfflineRecoveryIssuance,
  ) {
    // No provider means the default policy in force, which denies (fail closed).
    this.issuance = issuance ?? new OfflineRecoveryIssuancePolicy(prisma);
  }

  /** Admitted packs of the caller's schools, newest first, bounded at 100. */
  async list(
    tenantId: string,
    classId?: string,
    actorUserId?: string,
  ): Promise<OfflinePackView[]> {
    const ctx = await this.issuance.admit(
      tenantId,
      actorUserId,
      'offline.pack.list',
    );
    const classFilter = classId
      ? Prisma.sql`AND p.manifest->>'class_id' = ${classId}`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<OfflinePackRow[]>(Prisma.sql`
      SELECT p.id, p.tenant_id, p.name, p.version, p.data_size_bytes,
             p.manifest, p.is_current, p.created_at,
             p.profile_id, p.profile_generation,
             (SELECT COUNT(*)::int FROM offline_pack_downloads d
                WHERE d.pack_id = p.id AND d.tenant_id = p.tenant_id)
               AS download_count
      FROM offline_packs p
      WHERE p.tenant_id = ${tenantId}::uuid
        AND p.organization_id = ANY(${[...ctx.organizationIds]}::uuid[])
        AND p.profile_id = ${ctx.stamp.profile_id}
        AND p.profile_generation = ${ctx.stamp.profile_generation}
        ${classFilter}
      ORDER BY p.created_at DESC
      LIMIT ${OFFLINE_PACK_LIST_LIMIT}`);
    const views = rows
      .filter((r) => this.issuance.isCurrent(r, ctx))
      .map((r) => {
        const view = toOfflinePackView(r);
        view.manifest = projectOfflinePackManifest(
          view.manifest,
          this.issuance,
          ctx,
        );
        return view;
      });
    await attachOfflinePackRelations(
      this.prisma,
      tenantId,
      ctx.organizationIds,
      views,
    );
    return views;
  }

  /** FR-001: issue a pack stamped with the profile in force. */
  async create(
    tenantId: string,
    dto: CreateOfflinePackDto,
    actorUserId?: string,
  ): Promise<OfflinePackView> {
    const ctx = await this.issuance.admit(
      tenantId,
      actorUserId,
      'offline.pack.create',
    );
    const organizationId = resolveOfflinePackOrganization(ctx, dto.school_id);
    const manifest = stampOfflinePackManifest(
      {
        ...(dto.manifest ?? {}),
        description: dto.description ?? null,
        school_id: organizationId,
        course_id: dto.course_id ?? null,
        department_id: dto.department_id ?? null,
        class_id: dto.class_id ?? null,
        term_id: dto.term_id ?? null,
        file_count: dto.file_count ?? 0,
      },
      this.issuance,
      ctx,
    );
    const rows = await this.prisma.$queryRaw<OfflinePackRow[]>(Prisma.sql`
      INSERT INTO offline_packs
        (tenant_id, organization_id, name, version, pack_type,
         data_size_bytes, manifest, is_current,
         profile_id, profile_generation)
      VALUES (${tenantId}::uuid, ${organizationId}::uuid, ${dto.name}, '1',
              'content', ${dto.size_bytes ?? null}::bigint,
              ${JSON.stringify(manifest)}::jsonb, ${dto.is_published ?? false},
              ${ctx.stamp.profile_id}, ${ctx.stamp.profile_generation}::int)
      RETURNING id, tenant_id, name, version, data_size_bytes, manifest,
                is_current, created_at, profile_id, profile_generation,
                0::int AS download_count`);
    return toOfflinePackView(rows[0]);
  }

  /**
   * Records a download. The pack is read with tenant AND school predicates
   * first (a foreign pack_id is not found); a stale or unstamped pack refuses
   * with RELEASE.OPERATION.DISABLED; the download row carries the stamp.
   */
  async recordDownload(
    tenantId: string,
    userId: string,
    packId: string,
    deviceInfo?: Record<string, unknown>,
  ): Promise<void> {
    const ctx = await this.issuance.admit(
      tenantId,
      userId,
      'offline.pack.download',
    );
    const owned = await this.prisma.$queryRaw<
      { id: string; profile_id: string | null; profile_generation: number | null }[]
    >(Prisma.sql`
      SELECT id, profile_id, profile_generation FROM offline_packs
      WHERE id = ${packId}::uuid AND tenant_id = ${tenantId}::uuid
        AND organization_id = ANY(${[...ctx.organizationIds]}::uuid[])
      LIMIT 1`);
    if (!owned.length) throw new NotFoundException('Offline pack not found');
    this.issuance.assertCurrent(owned[0], ctx);
    const deviceId =
      deviceInfo && typeof deviceInfo.device_id === 'string'
        ? deviceInfo.device_id
        : null;
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO offline_pack_downloads
        (tenant_id, pack_id, user_id, device_id, profile_id, profile_generation)
      VALUES (${tenantId}::uuid, ${packId}::uuid, ${userId}::uuid, ${deviceId},
              ${ctx.stamp.profile_id}, ${ctx.stamp.profile_generation}::int)`);
  }

  async logInstall(
    tenantId: string,
    userId: string,
    deviceInfo?: Record<string, unknown>,
  ): Promise<void> {
    const pick = (k: string): string | null =>
      deviceInfo && typeof deviceInfo[k] === 'string' ? deviceInfo[k] : null;
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO pwa_installations
        (tenant_id, user_id, device_id, platform, browser)
      VALUES (${tenantId}::uuid, ${userId}::uuid, ${pick('device_id')},
              ${pick('platform')}, ${pick('browser')})`);
  }
}
