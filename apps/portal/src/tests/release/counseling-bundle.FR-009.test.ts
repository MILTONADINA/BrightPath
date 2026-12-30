import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { counselorRoutes } from '@/routes/counselor.routes';
import { studentRoutes } from '@/routes/student.routes';

/**
 * Feature 10 FR-009 (LB-06-F15): "Until an accepted release profile enables a
 * counseling operation, its routes, navigation, SDK operations and jobs MUST be
 * absent from the production artifact". A runtime route filter leaves the
 * lazy page chunks and the counseling API module in the bundle, so this test
 * BUILDS both counselor and student route modules as release entries (mode
 * "production", real Rollup, no env files read) and scans every emitted chunk.
 * Separate development controls must carry each family's screens and API.
 * This proves portal route-family artifacts, not standalone SDK/job artifacts
 * or backend denial of compiled-but-disabled operations (the rest of FR-009).
 */
// String literals of the route table and the API, not identifiers (the entry itself names `counselorRoutes`).
const COUNSELOR_MARKERS = ['"counselor"', 'portal/counseling', '/counseling\\b', 'Student Welfare'];
const STUDENT_MARKERS = [
  'student/counseling',
  'Counseling & Welfare',
  '/counseling\\b',
  '/students/counseling/sessions',
];
const MARKERS = [...new Set([...COUNSELOR_MARKERS, ...STUDENT_MARKERS])];
const COUNSELING_MODULE =
  /^src\/(?:pages\/(?:counselor\/|counseling\/|student\/(?:CounselingWelfarePage|StudentServicesPage)\.tsx)|hooks\/use(?:Counseling|StudentServices)|lib\/api\/counseling)/;

interface ChunkReport {
  file: string;
  size: number;
  hits: string[];
  modules: string[];
}

function bundle(mode: string, family = 'both'): ChunkReport[] {
  const run = spawnSync(
    process.execPath,
    [path.resolve(__dirname, 'counseling-bundle.build.mjs'), mode, JSON.stringify(MARKERS), family],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 230_000 }
  );
  expect(run.error).toBeUndefined();
  expect(run.stderr.slice(-2000)).toBe('');
  expect(run.status).toBe(0);
  return run.stdout
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as ChunkReport);
}

describe('FR-009 portal bundle absence; NOT_PROVEN (standalone SDK/job artifacts and compiled-but-disabled backend guard)', () => {
  it('control: a development bundle of the counselor route module carries the screens and API', () => {
    const chunks = bundle('development', 'counselor');
    expect(chunks.length).toBeGreaterThan(1);
    const hits = new Set(chunks.flatMap((c) => c.hits));
    expect([...hits].sort()).toEqual(
      COUNSELOR_MARKERS.map((m) => new RegExp(m, 'i').source).sort()
    );
    expect(chunks.flatMap((c) => c.modules)).toEqual(
      expect.arrayContaining([
        'src/pages/counselor/CounselorDashboard.tsx',
        'src/pages/counseling/ReferralForm.tsx',
        'src/lib/api/counseling.ts',
        'src/lib/api/counseling-cases.ts',
      ])
    );
    // The product module itself, in test mode: its route table mounts the counselor screens.
    expect(counselorRoutes.map((r) => r.path)).toEqual(
      expect.arrayContaining(['counselor', 'portal/counseling'])
    );
  }, 240_000);

  it('control: a development bundle of the student route module carries both escaping screens and APIs', () => {
    const chunks = bundle('development', 'student');
    expect(chunks.length).toBeGreaterThan(1);
    const hits = new Set(chunks.flatMap((c) => c.hits));
    expect([...hits]).toEqual(
      expect.arrayContaining(STUDENT_MARKERS.map((m) => new RegExp(m, 'i').source))
    );
    expect(chunks.flatMap((c) => c.modules)).toEqual(
      expect.arrayContaining([
        'src/pages/student/CounselingWelfarePage.tsx',
        'src/pages/student/StudentServicesPage.tsx',
        'src/hooks/useCounseling.ts',
        'src/hooks/useStudentServices.ts',
        'src/lib/api/counseling.ts',
        'src/lib/api/students/core.ts',
      ])
    );
    expect(studentRoutes.map((r) => r.path)).toEqual(
      expect.arrayContaining(['/student/counseling', '/student/services'])
    );
  }, 240_000);

  it.each(['production', 'staging'])(
    'FR-009: the %s bundle of both families has no counseling route, page chunk or API operation',
    (mode) => {
      const chunks = bundle(mode);
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.flatMap((c) => c.hits.map((h) => `${c.file}: ${h}`))).toEqual([]);
      expect(chunks.filter((c) => /counsel/i.test(c.file))).toEqual([]);
      expect(chunks.flatMap((c) => c.modules.filter((id) => COUNSELING_MODULE.test(id)))).toEqual(
        []
      );
    },
    240_000
  );
});
