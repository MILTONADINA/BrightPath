/**
 * BPB-LMS-CONTENT migration admission check (US-66.2, FR-004).
 *
 * Replays a migration chain statically (no database) and refuses a NEW LMS
 * aggregate unless it has tenant and leaf-school scope, RLS with a policy,
 * operation/version provenance, and keeps answer keys, accommodations, research
 * data and moderation evidence out of the ordinary row (those belong in the four
 * protected partition tables). An aggregate that treats created_at/updated_at (or a
 * bare publication/availability timestamp) as its availability or publication
 * authority is refused.
 *
 * Scope of the gate (so unrelated migrations are never blocked):
 *   - scope / RLS / provenance / timestamp checks apply to `lms_*` tables CREATED
 *     after LMS_ADMISSION_CUTOFF (the pre-existing LMS tables are baselined);
 *   - the protected-column check applies to every `lms_*` table and course_materials
 *     that a migration after the cutoff creates or alters;
 *   - the four partition tables must exist in the chain with RLS.
 *
 * Pure text analysis: no I/O. lms-migration-admission-run.helper.ts feeds it the
 * real supabase/migrations chain (and the Prisma schema) for the
 * `lms:migration-admission` command (backend/scripts/lms-migration-admission.ts).
 */

/** Last migration before the feature-66 migration; LMS tables created later are admitted by this gate. */
export const LMS_ADMISSION_CUTOFF =
  '20261110124002_attendance_enabled_status_guard.sql';

export interface LmsMigrationFile {
  name: string;
  sql: string;
}

export interface LmsAdmissionFinding {
  table: string;
  /** Machine-readable names of everything missing, e.g. `rls`, `scope:tenant_id`. */
  missing: string[];
}

export interface LmsAdmissionResult {
  admitted: boolean;
  findings: LmsAdmissionFinding[];
}

/** The four protected partitions (FR-004) and the column fragments that belong in them. */
export const LMS_PARTITION_TABLES = {
  answer_key: 'lms_answer_key_partitions',
  accommodation: 'lms_accommodation_partitions',
  research: 'lms_research_partitions',
  moderation: 'lms_moderation_partitions',
} as const;

const PROVENANCE_COLUMNS = [
  'version_no',
  'release_profile_version',
  'actor_authority_version',
  'operation_id',
  'publication_version_no',
];
const PUBLICATION_TIME_COLUMNS = [
  'published_at',
  'available_at',
  'available_from',
  'released_at',
  'release_at',
];

interface TableModel {
  name: string;
  createdIn: string;
  columns: Set<string>;
  rls: boolean;
  policies: number;
}

const stripComments = (sql: string): string =>
  sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');

/** Remove dollar-quoted bodies (function bodies) so their text is not read as DDL. */
const stripDollarQuoted = (sql: string): string =>
  sql.replace(/\$([A-Za-z_]*)\$[\s\S]*?\$\1\$/g, ' ');

function topLevelParts(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of body) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

const CONSTRAINT_START =
  /^(constraint|primary|unique|check|foreign|exclude|like)\b/i;

function createBody(statement: string): string | null {
  const open = statement.indexOf('(');
  const close = statement.lastIndexOf(')');
  return open === -1 || close <= open ? null : statement.slice(open + 1, close);
}

function replay(chain: readonly LmsMigrationFile[]): {
  tables: Map<string, TableModel>;
  touched: Set<string>;
} {
  const tables = new Map<string, TableModel>();
  const touched = new Set<string>();
  for (const file of [...chain].sort((a, b) => a.name.localeCompare(b.name))) {
    const statements = stripDollarQuoted(stripComments(file.sql)).split(';');
    for (const raw of statements) {
      const statement = raw.trim();
      const create =
        /^create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?public"?\.)?"?(\w+)"?\s*\(/i.exec(
          statement,
        );
      if (create) {
        const name = create[1].toLowerCase();
        const columns = new Set<string>();
        for (const part of topLevelParts(createBody(statement) ?? '')) {
          const text = part.trim();
          if (text && !CONSTRAINT_START.test(text)) {
            columns.add(text.split(/\s+/)[0].replace(/"/g, '').toLowerCase());
          }
        }
        tables.set(name, {
          name,
          createdIn: file.name,
          columns,
          rls: false,
          policies: 0,
        });
        continue;
      }
      const alter =
        /^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:"?public"?\.)?"?(\w+)"?\s+([\s\S]*)$/i.exec(
          statement,
        );
      if (alter) {
        const table = tables.get(alter[1].toLowerCase());
        if (!table) continue;
        if (/enable\s+row\s+level\s+security/i.test(alter[2])) table.rls = true;
        for (const add of alter[2].matchAll(
          /add\s+column\s+(?:if\s+not\s+exists\s+)?"?(\w+)"?/gi,
        )) {
          table.columns.add(add[1].toLowerCase());
          if (file.name > LMS_ADMISSION_CUTOFF) touched.add(table.name);
        }
        continue;
      }
      const policy =
        /^create\s+policy\s+"?\w+"?\s+on\s+(?:"?public"?\.)?"?(\w+)"?/i.exec(
          statement,
        );
      if (policy) {
        const table = tables.get(policy[1].toLowerCase());
        if (table) table.policies += 1;
      }
      const drop =
        /^drop\s+table\s+(?:if\s+exists\s+)?(?:"?public"?\.)?"?(\w+)"?/i.exec(
          statement,
        );
      if (drop) tables.delete(drop[1].toLowerCase());
    }
  }
  return { tables, touched };
}

const isLmsTable = (name: string): boolean =>
  name.startsWith('lms_') || name === 'course_materials';

const isPartition = (name: string): boolean =>
  (Object.values(LMS_PARTITION_TABLES) as string[]).includes(name);

/** Which partition a protected column name belongs to, or null for an ordinary column. */
export function protectedPartitionFor(column: string): string | null {
  if (
    /(^|_)answer_?keys?($|_)|(^|_)correct_answers?($|_)|marking_scheme/.test(
      column,
    )
  ) {
    return LMS_PARTITION_TABLES.answer_key;
  }
  if (/accommodations?/.test(column)) return LMS_PARTITION_TABLES.accommodation;
  if (/research/.test(column)) return LMS_PARTITION_TABLES.research;
  if (/moderation/.test(column)) return LMS_PARTITION_TABLES.moderation;
  return null;
}

/** Evaluate one new aggregate; returns the names of everything missing. */
function missingFor(table: TableModel): string[] {
  const missing: string[] = [];
  for (const scope of ['tenant_id', 'organization_id']) {
    if (!table.columns.has(scope)) missing.push(`scope:${scope}`);
  }
  if (!table.rls) missing.push('rls');
  if (table.policies === 0) missing.push('policy');
  if (!PROVENANCE_COLUMNS.some((column) => table.columns.has(column))) {
    missing.push('provenance');
  }
  const timeAuthority = PUBLICATION_TIME_COLUMNS.some((column) =>
    table.columns.has(column),
  );
  if (timeAuthority && !table.columns.has('version_no')) {
    missing.push('timestamp-authority');
  }
  return missing;
}

/**
 * Admit or refuse the LMS aggregates a migration chain defines. The result names,
 * per offending table, the missing scope columns, RLS policy, provenance and
 * partitions, so a reviewer can act on the refusal.
 */
export function admitLmsMigrations(
  chain: readonly LmsMigrationFile[],
): LmsAdmissionResult {
  const { tables, touched } = replay(chain);
  const findings: LmsAdmissionFinding[] = [];
  for (const table of tables.values()) {
    if (!isLmsTable(table.name) || isPartition(table.name)) continue;
    const created = table.createdIn > LMS_ADMISSION_CUTOFF;
    const missing = created ? missingFor(table) : [];
    if (created || touched.has(table.name)) {
      for (const column of table.columns) {
        const partition = protectedPartitionFor(column);
        if (partition) missing.push(`partition:${partition}`);
      }
    }
    if (missing.length > 0) findings.push({ table: table.name, missing });
  }
  for (const partition of Object.values(LMS_PARTITION_TABLES)) {
    const model = tables.get(partition);
    const missing: string[] = [];
    if (!model) missing.push('partition-table-missing');
    else {
      if (!model.rls) missing.push('rls');
      if (model.policies === 0) missing.push('policy');
      for (const scope of ['tenant_id', 'organization_id']) {
        if (!model.columns.has(scope)) missing.push(`scope:${scope}`);
      }
    }
    if (missing.length > 0) findings.push({ table: partition, missing });
  }
  return { admitted: findings.length === 0, findings };
}
