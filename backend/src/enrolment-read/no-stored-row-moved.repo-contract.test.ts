/**
 * Feature 96 FR-016 (AC8): nothing stored is moved, rewritten or deleted. A
 * census of every source file and migration of this slice.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..');
const MIGRATIONS = join(__dirname, '../../../supabase/migrations');

/** The reader files this slice routes through the helper. */
const READERS = [
  'enrollments/enrolment-exit-scope.helper.ts',
  'enrollments/enrolment-exit-write.helper.ts',
  'enrollments/enrollment-status-guard.ts',
  'attendance/attendance-configured-session.helper.ts',
  'attendance/attendance-entries-enrollment.helper.ts',
  'academic-publication/grade-draft-cohort.helper.ts',
  'academic-publication/grade-target.helper.ts',
  'finance-collection/obligations/finance-obligation-issue.helper.ts',
  'finance-collection/obligations/finance-obligation-capture.helper.ts',
  'students/students-list-page.helper.ts',
  'enrollments/enrollment-write-scope.guard.ts',
  'common/student-taught-by-staff.helper.ts',
  'common/student-list-scope.helper.ts',
  'guardians/guardians-teacher-relationship.helper.ts',
];

const helpers = readdirSync(__dirname)
  .filter((name) => name.endsWith('.ts'))
  .filter((name) => !/(\.spec|\.spec-helper|\.test)\.ts$/.test(name))
  .map((name) => `enrolment-read/${name}`);

const WRITE =
  /\b(student_enrollments|enrolment_memberships)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\b/g;

describe('FR-016 no stored enrolment row is moved or changed', () => {
  it('AC8 the only write is the existing withdrawal status change', () => {
    expect(helpers.length).toBeGreaterThan(5);
    const writes = [...helpers, ...READERS].flatMap((file) =>
      [...readFileSync(join(SRC, file), 'utf8').matchAll(WRITE)].map(
        (match) => `${file} ${match[1]}.${match[2]}`,
      ),
    );
    expect(writes).toEqual([
      'enrollments/enrollment-status-guard.ts student_enrollments.updateMany',
    ]);
  });

  it('AC8 no migration of this slice writes or alters either store', () => {
    const files = readdirSync(MIGRATIONS).filter((name) =>
      name.startsWith('202612230150'),
    );
    expect(files).toHaveLength(2);
    for (const file of files) {
      const sql = readFileSync(join(MIGRATIONS, file), 'utf8').replace(
        /--.*$/gm,
        '',
      );
      expect(sql).not.toMatch(
        /\b(UPDATE|DELETE\s+FROM|INSERT\s+INTO|ALTER\s+TABLE|TRUNCATE(\s+TABLE)?)\s+(ONLY\s+)?(public\.)?(student_enrollments|enrolment_memberships)\b/i,
      );
    }
  });
});
