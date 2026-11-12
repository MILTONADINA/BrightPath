import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';
import {
  OfflinePackRow,
  OfflinePackView,
  toOfflinePackView,
} from './offline-packs-view.helper';

export type { OfflinePackView } from './offline-packs-view.helper';

/**
 * offline_packs / offline_pack_downloads / pwa_installations are NOT
 * Prisma-modeled, so access goes through parameterised raw SQL; every
 * statement is tenant-scoped because the backend bypasses RLS.
 */

@Injectable()
export class OfflinePacksService {
  constructor(private readonly prisma: PrismaService) {}

  /** Attach course/department names via one tenant-scoped batch lookup each. */
  private async attachRelations(
    tenantId: string,
    views: OfflinePackView[],
  ): Promise<void> {
    const courseIds = [
      ...new Set(views.map((v) => v.course_id).filter((v): v is string => !!v)),
    ];
    const deptIds = [
      ...new Set(
        views.map((v) => v.department_id).filter((v): v is string => !!v),
      ),
    ];
    const [courses, departments] = await Promise.all([
      courseIds.length
        ? this.prisma.courses.findMany({
            // prisma-scan-allow-unbounded: bounded by the in:courseIds set.
            where: { tenant_id: tenantId, id: { in: courseIds } },
            select: { id: true, course_name: true },
          })
        : Promise.resolve([]),
      deptIds.length
        ? this.prisma.departments.findMany({
            // prisma-scan-allow-unbounded: bounded by the in:deptIds set.
            where: { tenant_id: tenantId, id: { in: deptIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);
    const courseName = new Map(courses.map((c) => [c.id, c.course_name]));
    const deptName = new Map(departments.map((d) => [d.id, d.name]));
    for (const v of views) {
      const cn = v.course_id ? courseName.get(v.course_id) : undefined;
      const dn = v.department_id ? deptName.get(v.department_id) : undefined;
      v.courses = cn ? { name: cn } : null;
      v.departments = dn ? { name: dn } : null;
    }
  }

  /** All packs in the caller's tenant, newest first, with a live download count. */
  async list(tenantId: string, classId?: string): Promise<OfflinePackView[]> {
    const classFilter = classId
      ? Prisma.sql`AND p.manifest->>'class_id' = ${classId}`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<OfflinePackRow[]>(Prisma.sql`
      SELECT p.id, p.tenant_id, p.name, p.version, p.data_size_bytes,
             p.manifest, p.is_current, p.created_at,
             (SELECT COUNT(*)::int FROM offline_pack_downloads d
                WHERE d.pack_id = p.id) AS download_count
      FROM offline_packs p
      WHERE p.tenant_id = ${tenantId}::uuid ${classFilter}
      ORDER BY p.created_at DESC
      LIMIT 200`);
    const views = rows.map((r) => toOfflinePackView(r));
    await this.attachRelations(tenantId, views);
    return views;
  }

  async create(
    tenantId: string,
    dto: CreateOfflinePackDto,
  ): Promise<OfflinePackView> {
    const manifest = {
      ...(dto.manifest ?? {}),
      description: dto.description ?? null,
      school_id: dto.school_id ?? null,
      course_id: dto.course_id ?? null,
      department_id: dto.department_id ?? null,
      class_id: dto.class_id ?? null,
      term_id: dto.term_id ?? null,
      file_count: dto.file_count ?? 0,
    };
    const rows = await this.prisma.$queryRaw<OfflinePackRow[]>(Prisma.sql`
      INSERT INTO offline_packs
        (tenant_id, name, version, pack_type, data_size_bytes, manifest, is_current)
      VALUES (${tenantId}::uuid, ${dto.name}, '1', 'content',
              ${dto.size_bytes ?? null}::bigint,
              ${JSON.stringify(manifest)}::jsonb, ${dto.is_published ?? false})
      RETURNING id, tenant_id, name, version, data_size_bytes, manifest,
                is_current, created_at, 0::int AS download_count`);
    return toOfflinePackView(rows[0]);
  }

  /** Records a download — tenant-scopes the pack first so a foreign pack_id
   *  can't be attributed into another tenant's analytics. */
  async recordDownload(
    tenantId: string,
    userId: string,
    packId: string,
    deviceInfo?: Record<string, unknown>,
  ): Promise<void> {
    const owned = await this.prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT id FROM offline_packs
      WHERE id = ${packId}::uuid AND tenant_id = ${tenantId}::uuid LIMIT 1`);
    if (!owned.length) throw new NotFoundException('Offline pack not found');
    const deviceId =
      deviceInfo && typeof deviceInfo.device_id === 'string'
        ? deviceInfo.device_id
        : null;
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO offline_pack_downloads (tenant_id, pack_id, user_id, device_id)
      VALUES (${tenantId}::uuid, ${packId}::uuid, ${userId}::uuid, ${deviceId})`);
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
