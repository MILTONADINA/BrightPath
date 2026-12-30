/**
 * Offline pack row -> portal view projection, extracted from
 * offline-packs.service.ts so the service stays under its line cap.
 *
 * Portal-facing shape - mirrors the `OfflinePack` interface in
 * apps/portal/src/lib/api/offline.ts. offline_packs / offline_pack_downloads /
 * pwa_installations are NOT Prisma-modeled, so access goes through
 * parameterised raw SQL; every statement is tenant-scoped in its WHERE/VALUES
 * because the backend connects as DB owner and bypasses RLS.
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

/** One `offline_packs` row as the raw SQL returns it. */
export interface OfflinePackRow {
  id: string;
  tenant_id: string;
  name: string;
  version: string | null;
  data_size_bytes: bigint | null;
  manifest: Record<string, unknown> | null;
  is_current: boolean | null;
  created_at: Date;
  download_count: number | bigint;
  /** Feature 28 FR-001: profile stamp written at issuance; NULL before it. */
  profile_id?: string | null;
  profile_generation?: number | null;
}

export function toOfflinePackView(row: OfflinePackRow): OfflinePackView {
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
