import * as fs from 'fs';
import * as path from 'path';
import {
  SUBJECT_CASCADE_CHILDREN,
  SUBJECT_DETACH_CHILDREN_COUNTED,
  SUBJECT_DELETE_GUARD_TABLES,
} from './subject-delete-guard.helper';

/**
 * F0530 — the enumeration itself is the fix, so the enumeration is what gets
 * pinned. An entry that no test asserts is an entry the next tidy-up deletes,
 * and deleting one here silently restores a data-loss hole: `subjects` is a
 * HARD delete and each of these children is `ON DELETE CASCADE` in the live DB.
 *
 * Two layers, deliberately:
 *
 *  1. EXPECTED_CASCADE_CHILDREN is an independent second copy written out by
 *     hand from the baseline DDL. It never reads the helper's list to decide
 *     what to check, so dropping a name from the helper FAILS this test. This
 *     layer runs everywhere, including the backend-only Docker mount.
 *  2. The DDL cross-check re-derives the truth from
 *     supabase/migrations/20260117000000_baseline.sql, so a NEW cascade child
 *     added to the schema also fails until it is counted. That file lives
 *     outside the backend/ mount used by the canonical Docker verification, so
 *     it can only run where the repo root is present; layer 1 is the floor that
 *     always runs.
 */

// Verbatim from `ON DELETE CASCADE` FKs on subjects(id) in the baseline DDL.
const EXPECTED_CASCADE_CHILDREN = [
  'class_subject_teachers',
  'class_subjects',
  'course_materials',
  'discussion_forums',
  'exam_timetable_entries',
  'grades',
  'lms_assignments',
  'online_quizzes',
  'practical_assessments',
  'staff_class_assignments',
  'staff_subject_assignments',
  'subject_assignments',
  'term_grade_summaries',
  'timetable_entries',
];

/**
 * DDL sources, both INSIDE backend/ so this cross-check runs in the canonical
 * Docker mount too. It used to read supabase/migrations directly, which does
 * not exist in that container, so `describe.skip` silently dropped four tests —
 * and four skipped tests are enough to fail-close the canonical receipt, which
 * is how nobody noticed the cross-check had never once run there.
 */
const DDL_SOURCES = [
  path.join(__dirname, '../../prisma/migrations/0_baseline/migration.sql'),
  path.join(__dirname, '../../prisma/applied-ddl.sql'),
].filter((file) => fs.existsSync(file));

/**
 * `[public.]x ADD CONSTRAINT ... FOREIGN KEY (subject_id) ... ON DELETE Y`
 *
 * Schema qualifier, quoting and the trailing ON UPDATE are all optional: the
 * repo's own applied migrations are written unqualified and unquoted, and a
 * regex that demands one house style silently reads a cascade as absent.
 */
const SUBJECT_FK =
  /(?:"?public"?\.)?"?([a-z_]+)"?\s+ADD CONSTRAINT\s+"?[a-z_]+"?\s+FOREIGN KEY\s*\(\s*"?subject_id"?\s*\)\s*REFERENCES\s+(?:"?public"?\.)?"?subjects"?\s*\(\s*"?id"?\s*\)\s*ON DELETE\s+(CASCADE|RESTRICT|SET NULL|SET DEFAULT|NO ACTION)/gi;

describe('subject delete guard — cascade child enumeration', () => {
  it('counts every live ON DELETE CASCADE child of subjects', () => {
    expect([...SUBJECT_CASCADE_CHILDREN].sort()).toEqual(
      [...EXPECTED_CASCADE_CHILDREN].sort(),
    );
  });

  // The six the previous fix missed. Called out by name so a regression names
  // itself in the failure output instead of showing a diff of 14 strings.
  it.each([
    'class_subject_teachers',
    'discussion_forums',
    'online_quizzes',
    'practical_assessments',
    'staff_class_assignments',
    'term_grade_summaries',
  ])('R-F0530b-counts-previously-missed-cascade-child: %s', (table) => {
    expect(SUBJECT_CASCADE_CHILDREN).toContain(table);
    expect(SUBJECT_DELETE_GUARD_TABLES).toContain(table);
  });

  it('keeps counting the SET NULL child that carries graded records', () => {
    expect(SUBJECT_DETACH_CHILDREN_COUNTED).toContain('assessments');
    expect(SUBJECT_DELETE_GUARD_TABLES).toContain('assessments');
  });

  it('guards exactly the cascade children plus the counted detach children', () => {
    expect([...SUBJECT_DELETE_GUARD_TABLES]).toEqual([
      ...SUBJECT_CASCADE_CHILDREN,
      ...SUBJECT_DETACH_CHILDREN_COUNTED,
    ]);
    expect(new Set(SUBJECT_DELETE_GUARD_TABLES).size).toBe(
      SUBJECT_DELETE_GUARD_TABLES.length,
    );
  });

  describe('cross-checked against the LIVE baseline DDL', () => {
    it('resolved its DDL sources instead of skipping the cross-check', () => {
      expect(DDL_SOURCES.length).toBeGreaterThan(0);
    });

    {
      const ddl = DDL_SOURCES.map((file) => fs.readFileSync(file, 'utf8')).join(
        '\n',
      );
      const rules = [...ddl.matchAll(SUBJECT_FK)].map((m) => ({
        table: m[1],
        onDelete: m[2],
      }));

      it('parsed the subject foreign keys (guards a vacuous regex)', () => {
        expect(rules.length).toBeGreaterThanOrEqual(21);
      });

      it('the hand-written expectation equals the DDL cascade set', () => {
        const cascade = rules
          .filter((r) => r.onDelete === 'CASCADE')
          .map((r) => r.table)
          .sort();
        expect(cascade).toEqual([...EXPECTED_CASCADE_CHILDREN].sort());
      });

      it('every DDL cascade child is guarded', () => {
        expect(
          rules.filter((x) => x.onDelete === 'CASCADE').length,
        ).toBeGreaterThan(0);
        for (const r of rules.filter((x) => x.onDelete === 'CASCADE'))
          expect(SUBJECT_DELETE_GUARD_TABLES).toContain(r.table);
      });

      it('no APPLIED migration after the baseline touches a subjects foreign key', () => {
        // backend/prisma/applied-ddl.sql is the verbatim post-baseline applied
        // DDL, vendored inside the mount and kept fresh by gate 31, so this
        // reads the same statements the old supabase/migrations scan did.
        const applied = DDL_SOURCES.filter((f) =>
          f.endsWith('applied-ddl.sql'),
        ).map((f) => fs.readFileSync(f, 'utf8'));
        expect(applied).toHaveLength(1);
        const touching = [...applied[0].matchAll(/REFERENCES[^;]*subjects/g)];
        expect(touching.map((m) => m[0])).toEqual([]);
      });
    }
  });
});
