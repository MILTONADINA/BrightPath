import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

interface ChunkReport {
  file: string;
  size: number;
  hits: string[];
  modules: string[];
}

const COUNSELING_MODULE =
  /src\/(pages\/(counselor|counseling)\/|pages\/student\/CounselingWelfarePage|hooks\/useCounseling|lib\/api\/counseling)/;
// Paths in SDK operations, not role labels, profile deny lists or marketing copy.
const MARKERS = [
  '["\'`]/(?:api/v1/)?counseling/',
  '["\'`]/(?:api/v1/)?disciplinary/counseling',
  '["\'`]/(?:api/v1/)?students/counseling/sessions',
  '["\'`]/(?:api/v1/)?disciplinary/students/[^;\\n]*?/summary',
];

function bundle(mode: string): ChunkReport[] {
  const run = spawnSync(
    process.execPath,
    [
      path.resolve(__dirname, 'counseling-bundle.build.mjs'),
      mode,
      JSON.stringify(MARKERS),
      'portal',
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  expect(run.stderr.slice(-3000)).toBe('');
  expect(run.status).toBe(0);
  return run.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as ChunkReport);
}

describe('FR-009 complete portal artifact exclusion (not full-platform counseling completion)', () => {
  it('FR-009 compiled student SDK: release and unknown modes deny both operations without transport; development and test retain them', () => {
    for (const mode of ['production', 'staging', 'development', 'test']) {
      const run = spawnSync(
        process.execPath,
        [path.resolve(__dirname, 'counseling-bundle.build.mjs'), mode, '[]', 'student-sdk'],
        { encoding: 'utf8' }
      );
      expect(run.stderr).toBe('');
      expect(run.status).toBe(0);
      const report = JSON.parse(run.stdout) as { calls: number; results: string[] };
      expect(report).toEqual(
        mode === 'development' || mode === 'test'
          ? { calls: 2, results: ['fulfilled', 'fulfilled'] }
          : { calls: 0, results: ['RELEASE.OPERATION.DISABLED', 'RELEASE.OPERATION.DISABLED'] }
      );
    }
  }, 60_000);

  it('FR-009 maps to both governed Blueprint requirements under CTO-PLAN100-RULINGS-001', () => {
    const feature = readFileSync(
      path.resolve(__dirname, '../../../../../features/feature-10-counseling.md'),
      'utf8'
    );
    const row = feature.split('\n').find((line) => line.startsWith('- **FR-009**'));
    expect(row).toContain('`BP-BLUEPRINT-0160-001`');
    expect(row).toContain('`BP-BLUEPRINT-0171-001`');
  });

  it('FR-009 navigation: even the most permissive principal has no counseling entry in release modes; development controls remain', () => {
    for (const mode of ['production', 'staging', '']) {
      const menu = buildNavigationItems(() => true, mode);
      expect(menu.length).toBeGreaterThan(20);
      expect(menu.filter((item) => /counsel/i.test(item.href))).toEqual([]);
    }
    expect(
      buildNavigationItems(() => true, 'development')
        .filter((item) => /counsel/i.test(item.href))
        .map((item) => item.href)
        .sort()
    ).toEqual(['/counselor/dashboard', '/counselor/sessions', '/counselor/welfare']);
  });

  it('FR-009: the entire production portal has no counseling page/hook/API module or executable SDK path, not just the counselor route entry', () => {
    const chunks = bundle('production');
    expect(chunks.length).toBeGreaterThan(100);
    expect(chunks.flatMap((chunk) => chunk.modules).some((id) => id.endsWith('src/main.tsx'))).toBe(
      true
    );
    expect(chunks.flatMap((chunk) => chunk.hits.map((hit) => `${chunk.file}: ${hit}`))).toEqual([]);
    expect(
      chunks.flatMap((chunk) => chunk.modules).filter((id) => COUNSELING_MODULE.test(id))
    ).toEqual([]);
  }, 300_000);

  it('FR-009 development control: the entire portal still carries counseling screens and SDK operations', () => {
    const chunks = bundle('development');
    expect(chunks.length).toBeGreaterThan(100);
    const modules = chunks.flatMap((chunk) => chunk.modules);
    for (const file of [
      'src/pages/student/CounselingWelfarePage.tsx',
      'src/lib/api/counseling.ts',
      'src/lib/api/counseling-cases.ts',
    ]) {
      expect(modules).toContain(file);
    }
    // The disciplinary wrappers are already tree-shaken in BOTH modes: the
    // source census found no caller. The other two SDK paths have live callers.
    expect(new Set(chunks.flatMap((chunk) => chunk.hits))).toEqual(
      new Set([MARKERS[0], MARKERS[2]].map((marker) => new RegExp(marker, 'i').source))
    );
  }, 300_000);
});
