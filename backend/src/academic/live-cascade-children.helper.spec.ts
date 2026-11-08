import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  LIVE_CASCADE_CHILDREN,
  LIVE_CASCADE_PARENTS,
  LIVE_CASCADE_PARENT_COLUMN,
  LiveCascadeChild,
  LiveCascadeCountClient,
  LiveCascadeCountUnverifiableError,
  assertNoLiveCascadeChildren,
  assertSafeIdentifier,
  countLiveCascadeChildren,
} from './live-cascade-children.helper';

/**
 * THE DRIFT TEST.
 *
 * The map in live-cascade-children.helper.ts exists because hand-listing these
 * tables failed five times. So this spec does NOT read the map to decide what
 * to check: it re-parses the LIVE DDL and re-derives the cascade set from the
 * `ON DELETE ...` clause itself, then asserts the map is a SUPERSET of what it
 * derived.
 *
 * DIRECTION MATTERS. Over-coverage only blocks a delete that was actually
 * safe; under-coverage destroys the graded record. So the assertion is
 * `derived ⊆ map`, never `derived == map` — an equality assertion is what
 * invited the earlier "tidy-up" that dropped live cascades the desired schema
 * had already flipped to RESTRICT.
 *
 * DDL SOURCES. The canonical file is
 * supabase/migrations/20260117000000_baseline.sql plus the migrations applied
 * through 20260726140338. That path is OUTSIDE the backend/ mount used by the
 * canonical Docker verification, so this spec ALSO accepts
 * backend/prisma/migrations/0_baseline/migration.sql, which is the same
 * baseline (its `public`-schema ADD CONSTRAINT statements are byte-identical;
 * it merely carries 16 extra `auth`-schema foreign keys). At least one source
 * must resolve — a spec that silently skips its only real assertion is exactly
 * the "dead check" this campaign keeps finding, so zero sources FAILS.
 */

const APPLIED_THROUGH = '20260726140338';

interface DdlSource {
  label: string;
  files: string[];
}

function resolveDdlSources(): DdlSource[] {
  const sources: DdlSource[] = [];

  // Same baseline, vendored inside backend/ so the backend-only Docker mount
  // can still re-derive instead of skipping. Listed FIRST because it is the
  // baseline; the applied migrations below are replayed on top of it.
  const prismaBaseline = join(
    __dirname,
    '..',
    '..',
    'prisma',
    'migrations',
    '0_baseline',
    'migration.sql',
  );
  if (existsSync(prismaBaseline)) {
    sources.push({
      label: 'backend/prisma/migrations/0_baseline/migration.sql',
      files: [prismaBaseline],
    });
  }

  // The post-baseline APPLIED migrations, vendored inside backend/ by
  // scripts/vendor-applied-ddl.mjs. Without this the backend-only Docker mount
  // sees the January baseline and NOTHING else — 148 applied migrations'
  // worth of cascades and columns invisible, and the drift test green anyway.
  const vendoredApplied = join(
    __dirname,
    '..',
    '..',
    'prisma',
    'applied-ddl.sql',
  );
  if (existsSync(vendoredApplied)) {
    sources.push({
      label: 'backend/prisma/applied-ddl.sql (vendored applied migrations)',
      files: [vendoredApplied],
    });
  }

  // The canonical live contract, when the repo root is present.
  const supabaseDir = join(
    __dirname,
    '..',
    '..',
    '..',
    'supabase',
    'migrations',
  );
  if (existsSync(supabaseDir)) {
    const applied = readdirSync(supabaseDir)
      .filter((f) => f.endsWith('.sql') && f.slice(0, 14) <= APPLIED_THROUGH)
      .sort()
      .map((f) => join(supabaseDir, f));
    sources.push({
      label: `supabase/migrations (applied through ${APPLIED_THROUGH})`,
      files: applied,
    });
  }

  return sources;
}

interface FkEdge {
  child: string;
  fkColumn: string;
  parent: string;
  parentColumn: string;
  onDelete: string;
  constraint?: string;
}

const ON_DELETE =
  /ON DELETE (CASCADE|RESTRICT|SET NULL|SET DEFAULT|NO ACTION)/i;

/**
 * Parse foreign keys and columns out of raw PostgreSQL DDL.
 *
 * Deliberately reads the `ON DELETE` VALUE, never the constraint NAME. Reading
 * a name out of a file and concluding anything about its delete rule is the
 * mistake that opened the department hole; a name-based check would happily
 * "confirm" a RESTRICT foreign key as a cascade.
 */
function parseDdl(chunks: string[]): {
  edges: Map<string, FkEdge>;
  columns: Map<string, Set<string>>;
} {
  const edges = new Map<string, FkEdge>();
  const columns = new Map<string, Set<string>>();
  const key = (e: { child: string; fkColumn: string; parent: string }) =>
    `${e.child}.${e.fkColumn}->${e.parent}`;
  const addColumn = (table: string, column: string) => {
    if (!columns.has(table)) columns.set(table, new Set());
    columns.get(table)!.add(column);
  };

  for (const sql of chunks) {
    // ALTER TABLE ... ADD CONSTRAINT / DROP CONSTRAINT, replayed in SOURCE
    // ORDER.
    //
    // These used to be two independent passes — every ADD, then every DROP — so
    // within a chunk a DROP always won regardless of where it appeared. The
    // applied migrations are concatenated into ONE chunk by
    // scripts/vendor-applied-ddl.mjs, and the repo's own idiom is
    // `DROP CONSTRAINT IF EXISTS x;` immediately followed by
    // `ADD CONSTRAINT x ... ON DELETE CASCADE;` — a drop-then-re-add. Two
    // passes deleted the re-added edge, silently losing three real cascades
    // (profiles.organization_id, user_invitations_v2.organization_id,
    // departments.organization_id). A guard derived from a parser that drops
    // edges under-counts exactly where it matters.
    const alter =
      /ALTER TABLE\s+(?:ONLY\s+)?(?:"?public"?\.)?"?(\w+)"?\s+ADD CONSTRAINT\s+"?(\w+)"?\s+FOREIGN KEY\s*\(([^)]+)\)\s*REFERENCES\s+(?:"?public"?\.)?"?(\w+)"?\s*\(\s*"?(\w+)"?\s*\)([^;]*)/gi;
    const drop =
      /ALTER TABLE\s+(?:IF EXISTS\s+)?(?:ONLY\s+)?(?:"?public"?\.)?"?(\w+)"?\s+DROP CONSTRAINT\s+(?:IF EXISTS\s+)?"?(\w+)"?/gi;

    type Statement =
      | { at: number; kind: 'add'; edge: FkEdge }
      | { at: number; kind: 'drop'; child: string; constraint: string };
    const statements: Statement[] = [];

    let m: RegExpExecArray | null;
    while ((m = alter.exec(sql))) {
      statements.push({
        at: m.index,
        kind: 'add',
        edge: {
          child: m[1],
          constraint: m[2],
          fkColumn: m[3].replace(/"/g, '').trim(),
          parent: m[4],
          parentColumn: m[5].replace(/"/g, '').trim(),
          onDelete: (ON_DELETE.exec(m[6])?.[1] ?? 'NO ACTION').toUpperCase(),
        },
      });
    }
    while ((m = drop.exec(sql))) {
      statements.push({
        at: m.index,
        kind: 'drop',
        child: m[1],
        constraint: m[2],
      });
    }

    statements.sort((a, b) => a.at - b.at);
    for (const statement of statements) {
      if (statement.kind === 'add') {
        edges.set(key(statement.edge), statement.edge);
        continue;
      }
      for (const [k, edge] of edges) {
        if (
          edge.child === statement.child &&
          edge.constraint === statement.constraint
        ) {
          edges.delete(k);
        }
      }
    }

    // CREATE TABLE bodies: column list, inline REFERENCES, table-level FK.
    const create =
      /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?(?:"?public"?\.)?"?(\w+)"?\s*\(([\s\S]*?)\n\s*\);/gi;
    while ((m = create.exec(sql))) {
      const table = m[1];
      if (!columns.has(table)) columns.set(table, new Set());
      for (const line of m[2].split('\n')) {
        const isConstraintLine =
          /^\s*(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|CHECK|EXCLUDE)\b/i.test(line);
        const column = /^\s*"?(\w+)"?\s+[a-zA-Z]/.exec(line);
        if (column && !isConstraintLine) addColumn(table, column[1]);

        const inline =
          /^\s*"?(\w+)"?\s+[^,]*?REFERENCES\s+(?:"?public"?\.)?"?(\w+)"?\s*\(\s*"?(\w+)"?\s*\)([^,]*)/i.exec(
            line,
          );
        if (inline && !isConstraintLine) {
          const edge: FkEdge = {
            child: table,
            fkColumn: inline[1],
            parent: inline[2],
            parentColumn: inline[3],
            onDelete: (
              ON_DELETE.exec(inline[4])?.[1] ?? 'NO ACTION'
            ).toUpperCase(),
          };
          edges.set(key(edge), edge);
        }

        const tableLevel =
          /FOREIGN KEY\s*\(\s*"?(\w+)"?\s*\)\s*REFERENCES\s+(?:"?public"?\.)?"?(\w+)"?\s*\(\s*"?(\w+)"?\s*\)([^,]*)/i.exec(
            line,
          );
        if (tableLevel) {
          const edge: FkEdge = {
            child: table,
            fkColumn: tableLevel[1],
            parent: tableLevel[2],
            parentColumn: tableLevel[3],
            onDelete: (
              ON_DELETE.exec(tableLevel[4])?.[1] ?? 'NO ACTION'
            ).toUpperCase(),
          };
          edges.set(key(edge), edge);
        }
      }
    }

    // ALTER TABLE ... ADD COLUMN (a later migration can add tenant_id).
    const addColumnStmt =
      /ALTER TABLE\s+(?:IF EXISTS\s+)?(?:ONLY\s+)?(?:"?public"?\.)?"?(\w+)"?\s+ADD COLUMN\s+(?:IF NOT EXISTS\s+)?"?(\w+)"?/gi;
    while ((m = addColumnStmt.exec(sql))) addColumn(m[1], m[2]);
  }

  return { edges, columns };
}

/** `table.fkColumn` — the identity a cascade child is tracked by. */
const childKey = (c: { table: string; fkColumn: string }) =>
  `${c.table}.${c.fkColumn}`;

/** Every LIVE `ON DELETE CASCADE` child of `parent`, derived from the DDL. */
function derivedCascadeChildren(
  edges: Map<string, FkEdge>,
  parent: string,
): string[] {
  return [...edges.values()]
    .filter((e) => e.parent === parent && e.onDelete === 'CASCADE')
    .map((e) => childKey({ table: e.child, fkColumn: e.fkColumn }))
    .sort();
}

/**
 * The drift check itself, factored out so it can be exercised against a
 * synthetic DDL below — a drift test nobody has ever seen fail is a drift test
 * nobody knows works.
 */
function cascadesMissingFromMap(
  edges: Map<string, FkEdge>,
  parent: string,
): string[] {
  const guarded = new Set(
    (LIVE_CASCADE_CHILDREN[parent] ?? []).map((c) => childKey(c)),
  );
  return derivedCascadeChildren(edges, parent).filter((k) => !guarded.has(k));
}

const SOURCES = resolveDdlSources();
const DDL = SOURCES.flatMap((s) => s.files).map((f) => readFileSync(f, 'utf8'));
const { edges: LIVE_EDGES, columns: LIVE_COLUMNS } = parseDdl(DDL);

/** Model names AND @@map'd table names, so a mapped model still counts. */
const PRISMA_TABLES = new Set(
  Prisma.dmmf.datamodel.models.flatMap((m) => [m.name, m.dbName ?? m.name]),
);

const COVERED_PARENTS = [
  'terms',
  'subjects',
  'courses',
  'programs',
  'grade_levels',
  'academic_years',
  'departments',
];

/**
 * Minimum CASCADE children the BASELINE alone yields per parent. Asserted so a
 * regex that silently stops matching cannot turn this whole spec green by
 * deriving nothing. `courses` is 8 from the baseline and 9 once the applied
 * migration 20260610190200 is in scope, hence the floor rather than equality.
 */
const MIN_DERIVED_CASCADES: Record<string, number> = {
  terms: 7,
  subjects: 14,
  courses: 8,
  programs: 4,
  grade_levels: 3,
  academic_years: 23,
  departments: 3,
};

describe('live-cascade-children.helper — DDL drift test', () => {
  it('resolved at least one live DDL source (a skipped drift test is a dead check)', () => {
    expect(SOURCES.length).toBeGreaterThan(0);
    expect(DDL.length).toBeGreaterThan(0);
  });

  it('parsed a real DDL, not an empty match set (guards a vacuous regex)', () => {
    // Raised from 900 after fixing the drop-then-re-add ordering bug: the
    // two-pass parser silently lost three real cascades, and a floor low
    // enough to pass either way would not have noticed.
    expect(LIVE_EDGES.size).toBeGreaterThanOrEqual(967);
    expect(LIVE_COLUMNS.size).toBeGreaterThanOrEqual(300);
    // The parser must read delete RULES, not just names.
    const rules = new Set([...LIVE_EDGES.values()].map((e) => e.onDelete));
    expect(rules).toContain('CASCADE');
    expect(rules).toContain('NO ACTION');
    expect(rules).toContain('RESTRICT');
    expect(rules).toContain('SET NULL');
  });

  it.each(COVERED_PARENTS)(
    'derives a non-empty cascade set for %s (non-vacuity floor)',
    (parent) => {
      expect(
        derivedCascadeChildren(LIVE_EDGES, parent).length,
      ).toBeGreaterThanOrEqual(MIN_DERIVED_CASCADES[parent]);
    },
  );

  // ── the assertion this file exists for ──
  it.each(COVERED_PARENTS)(
    'LIVE_CASCADE_CHILDREN is a superset of the DDL cascade set for %s',
    (parent) => {
      expect(cascadesMissingFromMap(LIVE_EDGES, parent)).toEqual([]);
    },
  );

  it('fails loudly when the DDL gains a cascade the map does not know', () => {
    // Synthetic DDL: a brand new table that cascades off terms(id). This is
    // what a future migration looks like to this spec, and it proves the
    // superset assertion above is live rather than trivially satisfiable.
    const { edges } = parseDdl([
      ...DDL,
      `ALTER TABLE "public"."term_grade_archive" ADD CONSTRAINT ` +
        `"term_grade_archive_term_id_fkey" FOREIGN KEY ("term_id") ` +
        `REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;`,
    ]);
    expect(cascadesMissingFromMap(edges, 'terms')).toEqual([
      'term_grade_archive.term_id',
    ]);
  });

  it('does NOT fail when the DDL gains a RESTRICT child (PostgreSQL already refuses those)', () => {
    const { edges } = parseDdl([
      ...DDL,
      `ALTER TABLE "public"."term_ledger" ADD CONSTRAINT ` +
        `"term_ledger_term_id_fkey" FOREIGN KEY ("term_id") ` +
        `REFERENCES "public"."terms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;`,
    ]);
    expect(cascadesMissingFromMap(edges, 'terms')).toEqual([]);
  });

  it('drops a cascade the DDL later removes rather than demanding it forever', () => {
    const { edges } = parseDdl([
      ...DDL,
      `ALTER TABLE "public"."term_grade_archive" ADD CONSTRAINT ` +
        `"term_grade_archive_term_id_fkey" FOREIGN KEY ("term_id") ` +
        `REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;`,
      `ALTER TABLE "public"."term_grade_archive" DROP CONSTRAINT IF EXISTS ` +
        `"term_grade_archive_term_id_fkey";`,
    ]);
    expect(cascadesMissingFromMap(edges, 'terms')).toEqual([]);
  });
});

describe('live-cascade-children.helper — what the old guards got wrong', () => {
  const has = (parent: string, table: string, fk: string) =>
    (LIVE_CASCADE_CHILDREN[parent] ?? []).some(
      (c) => c.table === table && c.fkColumn === fk,
    );

  it('R-terms: guards the graded record the old term guard erased', () => {
    // deleteTermSafely counted grades / student_enrollments / invoices. These
    // two were cascade-erased while the API returned 200, and they ARE the
    // graded record.
    expect(has('terms', 'student_report_cards', 'term_id')).toBe(true);
    expect(has('terms', 'term_grade_summaries', 'term_id')).toBe(true);
    // ...along with the other three it never counted.
    expect(has('terms', 'assessments', 'term_id')).toBe(true);
    expect(has('terms', 'exam_sessions', 'term_id')).toBe(true);
    expect(has('terms', 'timetables', 'term_id')).toBe(true);
  });

  it('R-terms: student_enrollments.term_id is NO ACTION, so it is NOT counted', () => {
    // The old guard counted it as if the guard were protecting it. PostgreSQL
    // already refuses that delete; counting it only blocked safe deletes.
    const edge = [...LIVE_EDGES.values()].find(
      (e) => e.child === 'student_enrollments' && e.fkColumn === 'term_id',
    );
    expect(edge?.onDelete).toBe('NO ACTION');
    expect(has('terms', 'student_enrollments', 'term_id')).toBe(false);
  });

  it('R-grade_levels: the inversion is corrected — RESTRICT children are out', () => {
    for (const table of ['classes', 'student_enrollments']) {
      const edge = [...LIVE_EDGES.values()].find(
        (e) => e.child === table && e.fkColumn === 'grade_level_id',
      );
      expect(edge?.onDelete).toBe('RESTRICT');
      expect(has('grade_levels', table, 'grade_level_id')).toBe(false);
    }
  });

  it('R-grade_levels: ...and the three real cascade children are in', () => {
    expect(
      has('grade_levels', 'exam_timetable_entries', 'grade_level_id'),
    ).toBe(true);
    expect(has('grade_levels', 'fee_structures', 'grade_level_id')).toBe(true);
    expect(has('grade_levels', 'form_streams', 'grade_level_id')).toBe(true);
  });

  it('R-courses: both cascade foreign keys of course_prerequisites are counted', () => {
    // Same table, two cascading columns. A table-name-keyed list can only hold
    // one of them, which is why entries are keyed by (table, fkColumn).
    expect(has('courses', 'course_prerequisites', 'course_id')).toBe(true);
    expect(
      has('courses', 'course_prerequisites', 'prerequisite_course_id'),
    ).toBe(true);
  });

  it('R-courses: exam_timetable_slots is guarded even though it post-dates the baseline', () => {
    // 20260610190200_wave_d_university.sql:245 —
    //   course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE
    // It is APPLIED, so it is live. It is absent from the baseline, so the
    // backend-only Docker run cannot derive it; this pins it there too.
    expect(has('courses', 'exam_timetable_slots', 'course_id')).toBe(true);
  });
});

/**
 * Map entries whose cascade is declared by a migration AFTER `APPLIED_THROUGH`,
 * so the parsed DDL above cannot back them yet. Each one is checked against its
 * own migration text. The resolution test requires this list to match the
 * unresolved tables EXACTLY, so an unexplained gap still fails, and so does an
 * entry left here after the ledger has moved past its migration. That second
 * failure is the intended trigger to remove it.
 */
const PENDING_LEDGER_CHILDREN: Readonly<Record<string, string>> = {
  fee_policy_versions:
    '20261107120320_fee_policy_versions_tenant_integrity.sql',
};

describe('live-cascade-children.helper — the map describes the live tables honestly', () => {
  const allEntries: Array<{ parent: string; child: LiveCascadeChild }> =
    Object.entries(LIVE_CASCADE_CHILDREN).flatMap(([parent, children]) =>
      children.map((child) => ({ parent, child })),
    );

  it('covers every parent it claims to, and each is keyed on a known column', () => {
    expect([...LIVE_CASCADE_PARENTS].sort()).toEqual(
      [...COVERED_PARENTS].sort(),
    );
    for (const parent of COVERED_PARENTS) {
      expect(LIVE_CASCADE_PARENT_COLUMN[parent]).toBe('id');
      // Every parent the DDL knows references its own id.
      const referenced = new Set(
        [...LIVE_EDGES.values()]
          .filter((e) => e.parent === parent)
          .map((e) => e.parentColumn),
      );
      expect([...referenced]).toEqual(['id']);
    }
  });

  it('lists no entry twice', () => {
    const keys = allEntries.map((e) => `${e.parent}:${childKey(e.child)}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('invents no table: every entry is a live DDL table or a Prisma model', () => {
    expect(allEntries.length).toBeGreaterThan(0);
    for (const { parent, child } of allEntries) {
      const known =
        LIVE_COLUMNS.has(child.table) || PRISMA_TABLES.has(child.table);
      expect(`${parent}:${child.table}:${known}`).toBe(
        `${parent}:${child.table}:true`,
      );
    }
  });

  it('records hasPrismaModel exactly as Prisma sees it', () => {
    // This flag is the point of the file: a `false` is a table no
    // tx.<table>.count() can reach. Getting it wrong in either direction
    // misleads whoever adopts this next.
    expect(allEntries.length).toBeGreaterThan(0);
    for (const { child } of allEntries) {
      expect(`${child.table}=${child.hasPrismaModel}`).toBe(
        `${child.table}=${PRISMA_TABLES.has(child.table)}`,
      );
    }
  });

  it('names the tables no Prisma delegate can ever count', () => {
    const invisible = [
      ...new Set(
        allEntries
          .filter((e) => !e.child.hasPrismaModel)
          .map((e) => e.child.table),
      ),
    ].sort();
    // Pinned by name so a "cleanup" that quietly models one of them (or drops
    // an entry) shows up here instead of in production.
    expect(invisible).toEqual([
      'class_subject_teachers',
      'course_prerequisites',
      'discussion_forums',
      'form_streams',
      'online_quizzes',
      'practical_assessments',
      'program_credit_requirements',
      'scholarships',
      'staff_class_assignments',
      'student_prefects',
      'student_report_cards',
      'student_scholarships',
      'term_grade_summaries',
      'transcripts',
    ]);
    for (const table of invisible) expect(PRISMA_TABLES.has(table)).toBe(false);
  });

  /**
   * BOTH directions, and it did not used to be.
   *
   * The old version asserted only the dangerous direction (a `true` that the
   * DDL cannot back), reasoning that a stale `false` merely falls back to the
   * parent foreign key. That reasoning was sound but it hid a real defect:
   * course_prerequisites, program_courses and student_scholarships were all
   * annotated `hasTenantId: false` on the strength of the January baseline,
   * while the APPLIED migration 20260321000002_add_tenant_id_to_fk_tables.sql
   * had already added tenant_id to every one of them — confirmed present in
   * the live database. Every course and program delete silently lost its
   * per-tenant breakdown, and no test could say so.
   *
   * The reason it could not say so is the same reason the annotations were
   * wrong: that migration was outside the DDL this spec could see. It is now
   * vendored at backend/prisma/applied-ddl.sql, so an exact match is both
   * safe and meaningful.
   */
  it('matches hasTenantId to the live DDL in BOTH directions', () => {
    expect(allEntries.length).toBeGreaterThan(0);
    for (const { child } of allEntries) {
      const columns = LIVE_COLUMNS.get(child.table);
      if (!columns) continue; // table post-dates the sources in scope
      expect(`${child.table}.tenant_id=${child.hasTenantId}`).toBe(
        `${child.table}.tenant_id=${columns.has('tenant_id')}`,
      );
    }
  });

  it('resolves every guarded table in the DDL, so that match is not vacuous', () => {
    // `continue` above skips unknown tables. If the DDL sources regress to the
    // baseline-only set again, that skip would swallow the whole assertion.
    // The only tables allowed to be unresolved are the PENDING ones, and each
    // is verified against its own migration in the next test.
    const unresolved = [
      ...new Set(
        allEntries
          .filter((e) => !LIVE_COLUMNS.has(e.child.table))
          .map((e) => e.child.table),
      ),
    ].sort();
    expect(unresolved).toEqual(Object.keys(PENDING_LEDGER_CHILDREN).sort());
  });

  it('backs each pending entry with its own migration, which must sit after the ledger', () => {
    // The backend-only Docker mount has no supabase/ directory and cannot read
    // the migration text, so this runs only where the source exists. The
    // resolution test above still runs everywhere.
    const migrationsDir = join(
      __dirname,
      '..',
      '..',
      '..',
      'supabase',
      'migrations',
    );
    if (!existsSync(migrationsDir)) return;
    for (const [table, file] of Object.entries(PENDING_LEDGER_CHILDREN)) {
      expect(file.slice(0, 14) > APPLIED_THROUGH).toBe(true);
      const sql = readFileSync(join(migrationsDir, file), 'utf8');
      expect(sql).toMatch(
        new RegExp(
          `ALTER TABLE public\\.${table} ADD CONSTRAINT \\w+\\s+` +
            'FOREIGN KEY \\(cohort_grade_level_id, tenant_id\\)\\s+' +
            'REFERENCES public\\.grade_levels \\(id, tenant_id\\) ON DELETE CASCADE',
        ),
      );
    }
  });
});

it('REGRESSION: a DROP then re-ADD in the SAME chunk keeps the re-added edge', () => {
  // The repo's own idiom, and the applied migrations are concatenated into a
  // single chunk. Two independent passes (all ADDs, then all DROPs) deleted
  // the edge that the re-ADD had just installed.
  const { edges } = parseDdl([
    'ALTER TABLE ONLY "public"."term_grade_archive" DROP CONSTRAINT IF EXISTS "term_grade_archive_term_id_fkey";\n' +
      'ALTER TABLE ONLY "public"."term_grade_archive" ADD CONSTRAINT "term_grade_archive_term_id_fkey" ' +
      'FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;',
  ]);
  const edge = [...edges.values()].find(
    (e) => e.child === 'term_grade_archive' && e.parent === 'terms',
  );
  expect(edge?.onDelete).toBe('CASCADE');
});

it('a DROP AFTER an ADD still removes the edge', () => {
  // The other direction must keep working: source order decides.
  const { edges } = parseDdl([
    'ALTER TABLE ONLY "public"."term_grade_archive" ADD CONSTRAINT "term_grade_archive_term_id_fkey" ' +
      'FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;\n' +
      'ALTER TABLE ONLY "public"."term_grade_archive" DROP CONSTRAINT "term_grade_archive_term_id_fkey";',
  ]);
  expect(
    [...edges.values()].find((e) => e.child === 'term_grade_archive'),
  ).toBeUndefined();
});

// ── countLiveCascadeChildren ────────────────────────────────────────────────

const PARENT_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '33333333-3333-4333-8333-333333333333';

/** Flatten a Prisma.Sql to searchable text (placeholders marked with `?`). */
function sqlText(query: unknown): string {
  const q = query as { strings?: string[]; text?: string; sql?: string };
  if (Array.isArray(q?.strings)) return q.strings.join(' ? ');
  return String(q?.text ?? q?.sql ?? '');
}
function sqlValues(query: unknown): unknown[] {
  return ((query as { values?: unknown[] })?.values ?? []) as unknown[];
}

interface FakeClient extends LiveCascadeCountClient {
  calls: Prisma.Sql[];
}

/**
 * A client shaped like the real transaction: it answers the UNION query with
 * one row per covered child, exactly as PostgreSQL would.
 */
function clientFor(
  parent: string,
  counts: Record<string, number | [number, number]> = {},
  overrides: Partial<Record<string, unknown>> = {},
): FakeClient {
  const calls: Prisma.Sql[] = [];
  return {
    calls,
    $queryRaw: (query: Prisma.Sql) => {
      calls.push(query);
      return Promise.resolve(
        LIVE_CASCADE_CHILDREN[parent].map((child) => {
          const raw = counts[childKey(child)] ?? 0;
          const [total, inTenant] = Array.isArray(raw) ? raw : [raw, raw];
          return {
            child_table: child.table,
            fk_column: child.fkColumn,
            total: BigInt(total),
            in_tenant: child.hasTenantId ? BigInt(inTenant) : null,
            ...overrides,
          };
        }),
      );
    },
  };
}

describe('countLiveCascadeChildren', () => {
  it('a malformed registry entry is not admitted by the allow-list built from the registry', async () => {
    const poisoned = {
      ...LIVE_CASCADE_CHILDREN.terms[0],
      table: 'terms; DROP TABLE terms',
    };
    LIVE_CASCADE_CHILDREN.terms.push(poisoned);
    const client = clientFor('terms');
    try {
      await expect(
        countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID),
      ).rejects.toThrow();
      expect(client.calls).toHaveLength(0);
    } finally {
      LIVE_CASCADE_CHILDREN.terms.pop();
    }
  });

  it('rejects a malformed registry entry as an unsafe allow-list entry, never dropping it', async () => {
    LIVE_CASCADE_CHILDREN.terms.push({
      ...LIVE_CASCADE_CHILDREN.terms[0],
      table: 'Mixed_Case',
    });
    const client = clientFor('terms');
    try {
      await expect(
        countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID),
      ).rejects.toThrow(/unsafe table allow-list entry/);
      expect(client.calls).toHaveLength(0);
    } finally {
      LIVE_CASCADE_CHILDREN.terms.pop();
    }
  });

  it('counts every covered child in one query, naming each live table', async () => {
    const client = clientFor('terms');
    const result = await countLiveCascadeChildren(
      client,
      'terms',
      'id',
      PARENT_ID,
      TENANT_ID,
    );
    expect(client.calls).toHaveLength(1);
    const text = sqlText(client.calls[0]);
    for (const child of LIVE_CASCADE_CHILDREN.terms) {
      expect(text).toContain(`public.${child.table}`);
    }
    expect(result.perTable).toHaveLength(LIVE_CASCADE_CHILDREN.terms.length);
    expect(result.total).toBe(0);
    expect(result.blocking).toEqual([]);
    expect(result.summary).toBe('');
  });

  it('counts tables Prisma does not model at all', async () => {
    // The whole reason this helper exists: no tx.student_report_cards delegate
    // exists, so a delegate-based guard reported "0 dependants" and the cascade
    // erased the graded record.
    const client = clientFor('terms', {
      'student_report_cards.term_id': 4,
      'term_grade_summaries.term_id': 9,
    });
    const result = await countLiveCascadeChildren(
      client,
      'terms',
      'id',
      PARENT_ID,
      TENANT_ID,
    );
    expect(result.total).toBe(13);
    expect(result.summary).toBe(
      '9 term_grade_summaries, 4 student_report_cards',
    );
    expect(result.blocking.map((b) => b.table)).toEqual([
      'term_grade_summaries',
      'student_report_cards',
    ]);
    expect(result.blocking[0].hasPrismaModel).toBe(false);
  });

  it('binds the parent id and tenant id as values, never as SQL text', async () => {
    const client = clientFor('terms');
    await countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID);
    const values = sqlValues(client.calls[0]);
    expect(values).toContain(PARENT_ID);
    expect(values).toContain(TENANT_ID);
    expect(sqlText(client.calls[0])).not.toContain(PARENT_ID);
  });

  it('tenant-qualifies every child that has a tenant_id column', async () => {
    // Prisma is service_role and bypasses RLS, so an unqualified count is the
    // only tenant scoping there would be.
    const client = clientFor('terms');
    await countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID);
    const segments = sqlText(client.calls[0]).split('UNION ALL');
    expect(segments).toHaveLength(LIVE_CASCADE_CHILDREN.terms.length);
    for (const segment of segments) {
      expect(segment).toContain('FILTER (WHERE tenant_id =');
    }
  });

  it('counts a child WITHOUT a tenant_id column through a parent of the caller tenant', async () => {
    // No LIVE table lacks tenant_id any more (20260321000002 closed the last
    // three), so this branch is exercised through a synthetic parent rather
    // than by claiming a real table has no tenant_id — which is exactly the
    // false assertion that let the stale annotations survive.
    const PARENT = 'synthetic_tenantless_parent';
    const children = LIVE_CASCADE_CHILDREN as unknown as Record<
      string,
      LiveCascadeChild[]
    >;
    const columns = LIVE_CASCADE_PARENT_COLUMN as unknown as Record<
      string,
      string
    >;
    children[PARENT] = [
      {
        table: 'legacy_tenantless_child',
        fkColumn: 'parent_id',
        hasTenantId: false,
        hasPrismaModel: false,
      },
    ];
    columns[PARENT] = 'id';
    try {
      const client = clientFor(PARENT);
      const result = await countLiveCascadeChildren(
        client,
        PARENT,
        'id',
        PARENT_ID,
        TENANT_ID,
      );
      const segment = sqlText(client.calls[0])
        .split('UNION ALL')
        .find((seg) => seg.includes('public.legacy_tenantless_child'))!;
      expect(segment).toBeDefined();
      // The child has no tenant_id column, so the only tenant_id this segment
      // may mention is the parent-scope subquery asserted below: remove that
      // one clause and no tenant_id may remain anywhere else.
      const outsideParentScope = segment.replace(
        /parent_id IN \(SELECT id FROM public\.\w+ WHERE tenant_id = [^)]*\)/,
        '',
      );
      expect(outsideParentScope).not.toContain('tenant_id');
      expect(outsideParentScope).not.toContain('FILTER (WHERE');
      expect(segment).toContain('NULL::bigint');
      // ... but the query itself scopes it to a parent row of the caller's
      // tenant, without relying on the caller having locked the parent first.
      expect(segment).toContain(
        `parent_id IN (SELECT id FROM public.${PARENT} WHERE tenant_id =`,
      );
      const row = result.perTable.find(
        (c) => c.table === 'legacy_tenantless_child',
      )!;
      expect(row.tenantCount).toBeNull();
      expect(row.foreignTenantCount).toBe(0);
    } finally {
      delete children[PARENT];
      delete columns[PARENT];
    }
  });

  it('tenant-qualifies the course cascades that migration 20260321000002 fixed', async () => {
    // REGRESSION: these three were annotated hasTenantId:false and produced
    // NULL::bigint here, so foreignTenantCount read 0 for every delete.
    const client = clientFor('courses');
    await countLiveCascadeChildren(
      client,
      'courses',
      'id',
      PARENT_ID,
      TENANT_ID,
    );
    const segments = sqlText(client.calls[0]).split('UNION ALL');
    for (const table of ['course_prerequisites', 'program_courses']) {
      const matching = segments.filter((seg) =>
        seg.includes(`public.${table}`),
      );
      expect(matching.length).toBeGreaterThan(0);
      for (const seg of matching) {
        expect(seg).toContain('FILTER (WHERE tenant_id =');
      }
    }
  });

  it('separates the same table when it cascades through two columns', async () => {
    const client = clientFor('courses', {
      'course_prerequisites.course_id': 2,
      'course_prerequisites.prerequisite_course_id': 5,
    });
    const result = await countLiveCascadeChildren(
      client,
      'courses',
      'id',
      PARENT_ID,
      TENANT_ID,
    );
    expect(result.total).toBe(7);
    expect(
      result.perTable.filter((c) => c.table === 'course_prerequisites'),
    ).toHaveLength(2);
  });

  it('reports cross-tenant rows instead of hiding them behind the tenant filter', async () => {
    // Blocking on the tenant-filtered count would let the cascade erase another
    // tenant's rows while reporting success.
    const client = clientFor('terms', { 'grades.term_id': [5, 3] });
    const result = await countLiveCascadeChildren(
      client,
      'terms',
      'id',
      PARENT_ID,
      TENANT_ID,
    );
    const grades = result.perTable.find((c) => c.table === 'grades')!;
    expect(grades.count).toBe(5);
    expect(grades.tenantCount).toBe(3);
    expect(grades.foreignTenantCount).toBe(2);
    expect(result.total).toBe(5);
  });

  it('accepts the numeric shapes a driver may return for a bigint', async () => {
    const client: LiveCascadeCountClient = {
      $queryRaw: () =>
        Promise.resolve(
          LIVE_CASCADE_CHILDREN.departments.map((child, i) => ({
            child_table: child.table,
            fk_column: child.fkColumn,
            total: [BigInt(1), 2, '3'][i],
            in_tenant: [BigInt(1), 2, '3'][i],
          })),
        ),
    };
    const result = await countLiveCascadeChildren(
      client,
      'departments',
      'id',
      PARENT_ID,
      TENANT_ID,
    );
    expect(result.total).toBe(6);
  });

  // ── fail closed ──
  it('refuses an unknown parent table rather than guessing', async () => {
    await expect(
      countLiveCascadeChildren(
        clientFor('terms'),
        'students',
        'id',
        PARENT_ID,
        TENANT_ID,
      ),
    ).rejects.toThrow(/no derived cascade map/);
  });

  it('refuses a parent column the foreign keys do not use', async () => {
    await expect(
      countLiveCascadeChildren(
        clientFor('terms'),
        'terms',
        'code',
        PARENT_ID,
        TENANT_ID,
      ),
    ).rejects.toThrow(/keyed on id/);
  });

  it.each([
    ['parent id', 'not-a-uuid', TENANT_ID],
    ['tenant id', PARENT_ID, 'not-a-uuid'],
  ])('refuses a malformed %s', async (_label, parentId, tenantId) => {
    await expect(
      countLiveCascadeChildren(
        clientFor('terms'),
        'terms',
        'id',
        parentId,
        tenantId,
      ),
    ).rejects.toThrow(/must be uuids/);
  });

  it('refuses when the client cannot run raw SQL', async () => {
    // "No delegate and no raw client" must not read as "no dependants".
    await expect(
      countLiveCascadeChildren(
        {} as LiveCascadeCountClient,
        'terms',
        'id',
        PARENT_ID,
        TENANT_ID,
      ),
    ).rejects.toBeInstanceOf(LiveCascadeCountUnverifiableError);
  });

  it('refuses when the query itself throws', async () => {
    const client: LiveCascadeCountClient = {
      $queryRaw: () => Promise.reject(new Error('relation does not exist')),
    };
    await expect(
      countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID),
    ).rejects.toThrow(
      /could not count its dependants \(relation does not exist\)/,
    );
  });

  it('refuses when the query rejects with something that is not an Error', async () => {
    const client: LiveCascadeCountClient = {
      $queryRaw: () => Promise.reject(undefined),
    };
    await expect(
      countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID),
    ).rejects.toThrow(/unknown error/);
  });

  it('refuses when the result is not a row set', async () => {
    const client: LiveCascadeCountClient = {
      $queryRaw: () => Promise.resolve({ total: 0 }),
    };
    await expect(
      countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID),
    ).rejects.toThrow(/no row set/);
  });

  it('refuses when a covered child is missing from the result set', async () => {
    const client: LiveCascadeCountClient = {
      $queryRaw: () =>
        Promise.resolve(
          LIVE_CASCADE_CHILDREN.terms.slice(1).map((child) => ({
            child_table: child.table,
            fk_column: child.fkColumn,
            total: BigInt(0),
            in_tenant: BigInt(0),
          })),
        ),
    };
    await expect(
      countLiveCascadeChildren(client, 'terms', 'id', PARENT_ID, TENANT_ID),
    ).rejects.toThrow(/could not count assessments\.term_id/);
  });

  it.each([['nonsense'], [null], [undefined], [''], [Number.NaN]])(
    'refuses when a count comes back as %p',
    async (total) => {
      const client: LiveCascadeCountClient = {
        $queryRaw: () =>
          Promise.resolve(
            LIVE_CASCADE_CHILDREN.departments.map((child) => ({
              child_table: child.table,
              fk_column: child.fkColumn,
              total,
              in_tenant: BigInt(0),
            })),
          ),
      };
      await expect(
        countLiveCascadeChildren(
          client,
          'departments',
          'id',
          PARENT_ID,
          TENANT_ID,
        ),
      ).rejects.toThrow(/must not be treated as empty/);
    },
  );

  it('refuses when a tenant-scoped child cannot be tenant-qualified', async () => {
    const client = clientFor('departments', {}, { in_tenant: 'nonsense' });
    await expect(
      countLiveCascadeChildren(
        client,
        'departments',
        'id',
        PARENT_ID,
        TENANT_ID,
      ),
    ).rejects.toThrow(/could not tenant-qualify/);
  });

  it('surfaces an unverifiable count as a 409 refusal, not a retryable 500', async () => {
    const error = await countLiveCascadeChildren(
      {} as LiveCascadeCountClient,
      'terms',
      'id',
      PARENT_ID,
      TENANT_ID,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getStatus()).toBe(409);
  });
});

describe('assertNoLiveCascadeChildren', () => {
  it('lets a genuinely unreferenced parent through', async () => {
    const result = await assertNoLiveCascadeChildren(
      clientFor('grade_levels'),
      'grade_levels',
      'id',
      PARENT_ID,
      TENANT_ID,
      'grade level',
    );
    expect(result.total).toBe(0);
  });

  it('refuses with a 409 that NAMES what blocks the delete', async () => {
    const client = clientFor('grade_levels', {
      'fee_structures.grade_level_id': 3,
      'form_streams.grade_level_id': 1,
    });
    const error = await assertNoLiveCascadeChildren(
      client,
      'grade_levels',
      'id',
      PARENT_ID,
      TENANT_ID,
      'grade level',
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).message).toBe(
      'Cannot delete grade level: 4 dependent record(s) would be permanently ' +
        'erased by the cascade (3 fee_structures, 1 form_streams). ' +
        'Remove or reassign them first.',
    );
  });

  it('orders equal counts by table name so the message is stable', async () => {
    const client = clientFor('departments', {
      'hod_assignments.department_id': 2,
      'department_delegations.department_id': 2,
    });
    const error = await assertNoLiveCascadeChildren(
      client,
      'departments',
      'id',
      OTHER_ID,
      TENANT_ID,
      'department',
    ).catch((e: unknown) => e);
    expect((error as ConflictException).message).toContain(
      '2 department_delegations, 2 hod_assignments',
    );
  });
});

describe('assertSafeIdentifier', () => {
  it('passes the lower-snake identifiers the map is built from', () => {
    expect(Object.values(LIVE_CASCADE_CHILDREN).flat().length).toBeGreaterThan(
      0,
    );
    for (const children of Object.values(LIVE_CASCADE_CHILDREN)) {
      for (const child of children) {
        expect(assertSafeIdentifier(child.table, 'table')).toBe(child.table);
        expect(assertSafeIdentifier(child.fkColumn, 'column')).toBe(
          child.fkColumn,
        );
      }
    }
  });

  it.each([
    'terms; DROP TABLE grades',
    'Terms',
    '"terms"',
    '',
    '1_terms',
    'public.terms',
  ])('refuses %p rather than interpolating it', (name) => {
    expect(() => assertSafeIdentifier(name, 'table')).toThrow(
      /refusing to build SQL with an unsafe table identifier/,
    );
  });
});
