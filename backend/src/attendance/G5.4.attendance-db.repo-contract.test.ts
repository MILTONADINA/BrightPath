import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * PREFLIGHT G5.4 (docs/release/V1_PREFLIGHT_EVIDENCE.md; feature-01 FR-002,
 * FR-015; feature-31 BP-ATTENDANCE-SESSION/COMMIT/CORRECT-001), database half.
 * The checked-in attendance migrations are applied unmodified to an in-process
 * PostgreSQL (PGlite) and the real triggers are driven:
 *  - an opened configured session with no marks stores every learner UNMARKED,
 *    and UNMARKED can never be committed as a mark;
 *  - roster drift (a learner joining or leaving the open roster) bumps
 *    roster_version, so a commit on the opened base is a typed roster conflict
 *    that persists nothing;
 *  - corrections append versions 2..n; UPDATE/DELETE of a correction or of the
 *    committed mark is refused, and the full history reads back in order.
 * The service half (drift detection against current enrolment, refusal and
 * counts-only details) is G5.4.attendance-preflight.spec.ts. Reading
 * supabase/migrations makes this a *.repo-contract.test.ts (gate [84]).
 * PGlite runs in a child process because jest cannot load it.
 */
jest.setTimeout(180_000);

const RUNNER = join(__dirname, 'g54-attendance-pglite-runner.mjs');
const MIGRATIONS_DIR = join(__dirname, '../../../supabase/migrations');

/**
 * The subject of this proof: the checked-in migrations, applied in this order,
 * and the refusal each one owns. The runner applies exactly this list; the
 * static half below fails if a named guard leaves the migration that is
 * supposed to declare it, before the dynamic half explains why.
 */
const SUBJECT = [
  {
    file: '20261110083001_attendance_configured_sessions.sql',
    guards: [
      'attendance.commit_incomplete',
      'attendance.roster_conflict',
      'append_only',
    ],
  },
  {
    file: '20261110124000_attendance_corrections.sql',
    guards: ['append_only'],
  },
  {
    file: '20261110124002_attendance_enabled_status_guard.sql',
    guards: ['attendance.status_not_enabled'],
  },
] as const;

interface Observed {
  error?: string;
  openStatuses: string[];
  unmarkedCommitRefusal: string | null;
  versionBump: number;
  staleCommitRefusal: string | null;
  commitsAfterStale: number;
  correctionUpdateRefusal: string | null;
  correctionDeleteRefusal: string | null;
  commitMarkUpdateRefusal: string | null;
  history: { version_no: number; status: string; reason: string | null }[];
}

describe('PREFLIGHT G5.4 attendance database guards', () => {
  let observed: Observed;
  beforeAll(() => {
    observed = JSON.parse(
      execFileSync(process.execPath, [RUNNER, ...SUBJECT.map((m) => m.file)], {
        cwd: join(__dirname, '../..'),
        encoding: 'utf8',
      }),
    ) as Observed;
  });

  it.each(SUBJECT.map((m) => [m.file, m.guards] as const))(
    'G5.4: the checked-in migration %s declares the guards this proof drives',
    (file, guards) => {
      const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
      for (const guard of guards) expect(sql).toContain(guard);
    },
  );

  it('G5.4: the scenario ran to completion against the real migrations', () => {
    expect(observed.error).toBeUndefined();
  });

  it('G5.4: an unmarked configured session stores every learner UNMARKED and cannot commit UNMARKED', () => {
    expect(observed.openStatuses).toEqual(['UNMARKED']);
    expect(observed.unmarkedCommitRefusal).toMatch(
      /attendance\.status_not_enabled|attendance\.commit_incomplete/,
    );
  });

  it('G5.4: roster drift after open bumps roster_version and a commit on the opened base persists nothing', () => {
    expect(observed.versionBump).toBe(2);
    expect(observed.staleCommitRefusal).toMatch(/attendance\.roster_conflict/);
    expect(observed.commitsAfterStale).toBe(0);
  });

  it('G5.4: corrections are append-only and the original mark plus every version read back', () => {
    expect(observed.correctionUpdateRefusal).toMatch(/append_only/);
    expect(observed.correctionDeleteRefusal).toMatch(/append_only/);
    expect(observed.commitMarkUpdateRefusal).toMatch(/append_only/);
    expect(observed.history).toEqual([
      { version_no: 1, status: 'PRESENT', reason: null },
      { version_no: 2, status: 'ABSENT', reason: 'left at break' },
      { version_no: 3, status: 'PRESENT', reason: 'returned' },
    ]);
  });
});
