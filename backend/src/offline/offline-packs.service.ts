import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';

/**
 * Portal-facing shape — mirrors the `OfflinePack` interface in
 * apps/portal/src/lib/api/offline.ts. offline_packs / offline_pack_downloads /
 * pwa_installations are NOT Prisma-modeled, so access goes through parameterised
 * raw SQL; every statement is tenant-scoped in its WHERE/VALUES because the
 * backend connects as DB owner and bypasses RLS. Non-column fields are derived
 * from the manifest / download rows so the portal contract holds without churn.
 */
export interface OfflinePackView {
  id: string;
  tenant_id: string;
  school_id: string | null;
  name: string;
  description: string | null;
  course_id: string | null;
  department_id: string | null;
  class_id: string | null;
  term_id: string | null;
  manifest: Record<string, unknown>;
  size_bytes: number | null;
  file_count: number;
  version: number;
  is_published: boolean;
  published_at: string | null;
  download_count: number;
  created_at: string;
  // Resolved relations the portal management page renders as badges. Derived
  // from the manifest course_id / department_id via a tenant-scoped batch
  // lookup in list(); null when unset or unresolved.
  courses: { name: string } | null;
  departments: { name: string } | null;
}

interface PackRow {
  id: string;
  tenant_id: string;
  name: string;
  version: string | null;
  data_size_bytes: bigint | null;
  manifest: Record<string, unknown> | null;
  is_current: boolean | null;
  created_at: Date;
  download_count: number | bigint;
}

@Injectable()
export class OfflinePacksService {
  constructor(private readonly prisma: PrismaService) {}

  private toView(row: PackRow): OfflinePackView {
    const m = row.manifest ?? {};
    const str = (k: string): string | null =>
      typeof m[k] === 'string' ? m[k] : null;
    const parsed = parseInt(String(row.version ?? '1'), 10);
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      school_id: str('school_id'),
      name: row.name,
      description: str('description'),
      course_id: str('course_id'),
      department_id: str('department_id'),
      class_id: str('class_id'),
      term_id: str('term_id'),
      manifest: m,
      size_bytes:
        row.data_size_bytes != null ? Number(row.data_size_bytes) : null,
      file_count: typeof m.file_count === 'number' ? m.file_count : 0,
      version: Number.isFinite(parsed) ? parsed : 1,
      is_published: Boolean(row.is_current),
      published_at: row.is_current ? row.created_at.toISOString() : null,
      download_count: Number(row.download_count ?? 0),
      created_at: row.created_at.toISOString(),
      courses: null,
      departments: null,
    };
  }

  /** Attach course/department names for the given views via one tenant-scoped
   *  batch lookup each, so the portal can render its relation badges. */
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
            where: { tenant_id: tenantId, id: { in: courseIds } },
            select: { id: true, course_name: true },
          })
        : Promise.resolve([]),
      deptIds.length
        ? this.prisma.departments.findMany({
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
    const rows = await this.prisma.$queryRaw<PackRow[]>(Prisma.sql`
      SELECT p.id, p.tenant_id, p.name, p.version, p.data_size_bytes,
             p.manifest, p.is_current, p.created_at,
             (SELECT COUNT(*)::int FROM offline_pack_downloads d
                WHERE d.pack_id = p.id) AS download_count
      FROM offline_packs p
      WHERE p.tenant_id = ${tenantId}::uuid ${classFilter}
      ORDER BY p.created_at DESC
      LIMIT 200`);
    const views = rows.map((r) => this.toView(r));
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
    const rows = await this.prisma.$queryRaw<PackRow[]>(Prisma.sql`
      INSERT INTO offline_packs
        (tenant_id, name, version, pack_type, data_size_bytes, manifest, is_current)
      VALUES (${tenantId}::uuid, ${dto.name}, '1', 'content',
              ${dto.size_bytes ?? null}::bigint,
              ${JSON.stringify(manifest)}::jsonb, ${dto.is_published ?? false})
      RETURNING id, tenant_id, name, version, data_size_bytes, manifest,
                is_current, created_at, 0::int AS download_count`);
    return this.toView(rows[0]);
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
