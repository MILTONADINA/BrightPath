import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';

/**
 * Portal-facing shape — mirrors the `OfflinePack` interface in
 * apps/portal/src/lib/api/offline.ts. offline_packs / offline_pack_downloads /
 * pwa_installations are NOT Prisma-modeled, so access goes through parameterised
 * raw SQL; every statement carries tenant AND school predicates because the
 * backend connects as DB owner and bypasses RLS. Feature 69: the routes are
 * gated by OfflineLmsPackGate; downloads (lease-bound) live in the gate and
 * POST /lms/pwa/install is disabled in release 1, so no install write exists.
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

  /** Attach course/department names via one tenant-scoped batch lookup each. */
  private async attachRelations(
    tenantId: string,
    organizationId: string,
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
            where: {
              tenant_id: tenantId,
              organization_id: organizationId,
              id: { in: deptIds },
            },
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

  /** One school's packs, newest first, one bounded page (max 100). */
  async list(
    tenantId: string,
    organizationId: string,
    page: { classId?: string; limit?: number; offset?: number },
  ): Promise<OfflinePackView[]> {
    const limit = Math.min(Math.max(page.limit ?? 25, 1), 100);
    const offset = Math.max(page.offset ?? 0, 0);
    const classFilter = page.classId
      ? Prisma.sql`AND p.manifest->>'class_id' = ${page.classId}`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<PackRow[]>(Prisma.sql`
      SELECT p.id, p.tenant_id, p.name, p.version, p.data_size_bytes,
             p.manifest, p.is_current, p.created_at,
             (SELECT COUNT(*)::int FROM offline_pack_downloads d
                WHERE d.pack_id = p.id AND d.tenant_id = p.tenant_id)
               AS download_count
      FROM offline_packs p
      WHERE p.tenant_id = ${tenantId}::uuid
        AND p.manifest->>'school_id' = ${organizationId} ${classFilter}
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ${limit} OFFSET ${offset}`);
    const views = rows.map((r) => this.toView(r));
    await this.attachRelations(tenantId, organizationId, views);
    return views;
  }

  /** The school comes from the gate-verified organization, never the body. */
  async create(
    tenantId: string,
    organizationId: string,
    dto: CreateOfflinePackDto,
  ): Promise<OfflinePackView> {
    const manifest = {
      ...(dto.manifest ?? {}),
      description: dto.description ?? null,
      school_id: organizationId,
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
}
