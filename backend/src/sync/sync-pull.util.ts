import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

// HIGH-PII (offline parity): the offline-pack PULL must mirror the ONLINE LIST
// projection — NOT SELECT *. SELECT * leaked national_id / date_of_birth /
// guardian_* (students) and salary / bank_* / national_id / tax_pin / nssf /
// nhif / address / emergency_* (staff) to every device. These column lists are
// the broadest SAFE set the online list endpoints expose, so the offline roster
// still renders while PII stays on the access-controlled detail path.
//
// The identifiers are static, code-controlled literals (no user input), so
// Prisma.raw is safe here; tenant_id / since / cursor stay parameterized below.

// Mirrors STUDENTS_LIST_SELECT: identity scalars the portal Students list
// renders + the sync-protocol columns (tenant scope + updated_at cursor).
const STUDENTS_SYNC_COLUMNS = Prisma.raw(
  'id, organization_id, admission_number, first_name, last_name, ' +
    'current_status, updated_at',
);

// Mirrors STAFF_IDENTITY_SELECT: staff identity fields a roster/timetable cell
// renders + department (non-PII, online list renders it) + sync columns.
const STAFF_SYNC_COLUMNS = Prisma.raw(
  'id, organization_id, user_id, staff_number, designation, ' +
    'department, updated_at',
);

/**
 * FR-028 school leaf predicate. A school-scoped actor pulls only rows whose
 * organization_id is one of its authorized schools; a tenant-wide actor gets no
 * extra predicate. An empty school list matches nothing (fail closed).
 */
export function schoolPullPredicate(scope: ActorOrganizationScope): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  return Prisma.sql`AND organization_id = ANY(${scope.organizationIds}::uuid[])`;
}

// Rows per internal page. The pull returns the FULL set (all pages stitched).
const PAGE = 500;

/**
 * Cursor-paginate a raw offline-pack pull over the ENTIRE result set.
 *
 * The old single `LIMIT 100` truncated any roster table with >100 rows, and
 * because getOfflinePack advances the sync cursor (lastSync) to `now` on every
 * success, the undelivered rows (updated_at <= now) were PERMANENTLY excluded
 * from every later `since` pull — offline-first silently broke for any school
 * with a >100-row roster. This walks id ASC past `cursor` until a short page,
 * so the device receives the complete roster.
 */
async function pullAll(
  buildPage: (cursor: string | null) => Promise<Array<{ id: string }>>,
): Promise<unknown[]> {
  const out: Array<{ id: string }> = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await buildPage(cursor);
    if (!page.length) break;
    // INV-TRUTH-006 / INV-VERIFY-013: page LIMIT bounded PostgreSQL work, not
    // the stitched offline response; fail before tenant-sized rows enter memory.
    assertMaterializationWithinLimit(
      out.length,
      page.length,
      'offline sync table',
    );
    out.push(...page);
    if (page.length < PAGE) break;
    cursor = page[page.length - 1].id;
  }
  return out;
}

/**
 * Offline-pack roster pull. Each table maps to its own parameterized query (no
 * table-name interpolation); soft-delete predicates and the SAFE column
 * projections match the prior behavior. Every table now pulls its FULL set via
 * an id-cursor loop instead of a fixed LIMIT 100.
 */
export async function pullOfflineTable(
  prisma: PrismaService,
  table: string,
  tenantId: string,
  since: Date | null,
  scope: ActorOrganizationScope,
): Promise<unknown[]> {
  const school = schoolPullPredicate(scope);
  switch (table) {
    case 'students':
      // students carries deleted_at — never pull tombstoned rows to a device.
      return pullAll((cursor) =>
        since
          ? prisma.$queryRaw`SELECT ${STUDENTS_SYNC_COLUMNS} FROM students WHERE tenant_id = ${tenantId}::uuid ${school} AND deleted_at IS NULL AND updated_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`
          : prisma.$queryRaw`SELECT ${STUDENTS_SYNC_COLUMNS} FROM students WHERE tenant_id = ${tenantId}::uuid ${school} AND deleted_at IS NULL AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`,
      );
    case 'classes':
      // classes uses is_active=false as its soft-delete tombstone.
      return pullAll((cursor) =>
        since
          ? prisma.$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid ${school} AND is_active = true AND updated_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`
          : prisma.$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid ${school} AND is_active = true AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`,
      );
    case 'subjects':
      return pullAll((cursor) =>
        since
          ? prisma.$queryRaw`SELECT * FROM subjects WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`
          : prisma.$queryRaw`SELECT * FROM subjects WHERE tenant_id = ${tenantId}::uuid AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`,
      );
    case 'staff':
      // staff carries deleted_at — a tombstoned staff row must not sync as live.
      return pullAll((cursor) =>
        since
          ? prisma.$queryRaw`SELECT ${STAFF_SYNC_COLUMNS} FROM staff WHERE tenant_id = ${tenantId}::uuid ${school} AND deleted_at IS NULL AND updated_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`
          : prisma.$queryRaw`SELECT ${STAFF_SYNC_COLUMNS} FROM staff WHERE tenant_id = ${tenantId}::uuid ${school} AND deleted_at IS NULL AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`,
      );
    default:
      return [];
  }
}

/**
 * Incremental TOMBSTONE pull: the ids soft-deleted/deactivated since `since`.
 *
 * The live-row pull above excludes soft-deleted rows (deleted_at IS NULL /
 * is_active = true), so an incremental `since` pull never signals a deletion —
 * a withdrawn student, soft-deleted staff row, or deactivated class would
 * persist on the device forever (stale roster + lingering PII). This returns the
 * ids tombstoned AFTER the device's last sync so the client can evict them. Only
 * meaningful for an incremental pull; a full pull (since=null) rebuilds fresh.
 * Returns [] for tables with no soft-delete concept (e.g. subjects).
 */
export async function pullOfflineTombstones(
  prisma: PrismaService,
  table: string,
  tenantId: string,
  since: Date,
  scope: ActorOrganizationScope,
): Promise<string[]> {
  const school = schoolPullPredicate(scope);
  const buildPage = (cursor: string | null): Promise<Array<{ id: string }>> => {
    switch (table) {
      case 'students':
        return prisma.$queryRaw`SELECT id FROM students WHERE tenant_id = ${tenantId}::uuid ${school} AND deleted_at IS NOT NULL AND deleted_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`;
      case 'staff':
        return prisma.$queryRaw`SELECT id FROM staff WHERE tenant_id = ${tenantId}::uuid ${school} AND deleted_at IS NOT NULL AND deleted_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`;
      case 'classes':
        return prisma.$queryRaw`SELECT id FROM classes WHERE tenant_id = ${tenantId}::uuid ${school} AND is_active = false AND updated_at > ${since} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid) ORDER BY id ASC LIMIT ${PAGE}`;
      default:
        return Promise.resolve([]);
    }
  };
  const rows = (await pullAll(buildPage)) as Array<{ id: string }>;
  return rows.map((r) => r.id);
}
