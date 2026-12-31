/**
 * Feature 96 FR-023: no writer of the enrolment and membership tables exists
 * that is neither locked nor on the exempt list.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  EXEMPT_WRITERS,
  LOCKED_WRITERS,
} from './learner-year-writers.spec-helper';

const SRC = join(__dirname, '..');
const TABLES =
  '(?:student_enrollments|enrolment_memberships|enrolment_membership_ends)';
const WRITES = [
  // Model writes, on any client.
  new RegExp(
    `\\b${TABLES}\\??\\.(?:create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany)\\b`,
    'g',
  ),
  // Raw SQL.
  new RegExp(
    `\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+(?:public\\.)?"?${TABLES}\\b`,
    'g',
  ),
  // Nested relation writes.
  new RegExp(
    `\\b${TABLES}:\\s*\\{\\s*(?:create|createMany|update|upsert|delete)\\b`,
    'g',
  ),
  // Deleting a learner cascades to the rows.
  /\bstudents\??\.(?:delete|deleteMany)\(/g,
];

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory())
      return entry.name === 'testing' ? [] : sources(path);
    return /\.(ts|mjs)$/.test(entry.name) &&
      !/\.(spec|test)\.ts$|spec-helper/.test(entry.name)
      ? [path]
      : [];
  });
}

/** Comments name writes without making them. */
const code = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function writersOf(files: ReadonlyMap<string, string>): Map<string, number> {
  const found = new Map<string, number>();
  for (const [file, text] of files) {
    const count = WRITES.reduce(
      (sum, pattern) => sum + (code(text).match(pattern)?.length ?? 0),
      0,
    );
    if (count > 0) found.set(file, count);
  }
  return found;
}

const listed = [...LOCKED_WRITERS, ...EXEMPT_WRITERS];
const expected = new Map(listed.map((w) => [w.file, w.writes]));

describe('BP-ENROLMENT-CREATE-001 FR-023: the writer census', () => {
  const tree = new Map(
    sources(SRC).map((path) => [
      relative(SRC, path),
      readFileSync(path, 'utf8'),
    ]),
  );

  it('finds exactly the listed writers, each once on one list', () => {
    expect(expected.size).toBe(listed.length);
    expect(Object.fromEntries(writersOf(tree))).toEqual(
      Object.fromEntries(expected),
    );
  });

  // The restore writes through `tx[table]`, which no pattern above can see.
  it('the backup restore writes none of these tables', () => {
    const restore = tree.get('backup/backup-restore.service.ts') ?? '';
    const list = /RESTORE_ORDER = \[([\s\S]*?)\]/.exec(restore)?.[1];
    expect(list).toContain('academic_years');
    expect(list).not.toMatch(new RegExp(TABLES));
  });

  // Two exemptions rest on who calls: a new caller must be looked at.
  const callers = (pattern: RegExp) =>
    [...tree]
      .filter(([, text]) => pattern.test(code(text)))
      .map(([file]) => file);

  it('only the FR-014 exit ends a row without the held-year check', () => {
    expect(callers(/,\s*'allow',?\s*\)/)).toEqual([
      'enrollments/enrolment-exit-write.helper.ts',
    ]);
  });

  it('a first-class row is attached only where the learner is created', () => {
    expect(callers(/\.attachEnrollment\(/)).toEqual([
      'students/students-mutations.service.ts',
    ]);
  });

  it.each([
    'await tx.enrolment_memberships.create({ data });',
    'await db.student_enrollments.updateMany({});',
    'await tx.$executeRaw`UPDATE student_enrollments SET status = 1`;',
  ])('sees a new writer: %s', (planted) => {
    expect(writersOf(new Map([['new.ts', planted]])).get('new.ts')).toBe(1);
  });
});
