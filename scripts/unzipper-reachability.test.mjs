import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const config =
  process.env.UNZIPPER_RULE_CONFIG || path.join(root, '.claude/semgrep/brightpath-invariants.yml');
const sources = [
  "import * as renamed from 'unzipper'; renamed.Extract({ path: dest });",
  "import renamed from 'unzipper'; renamed.Open.buffer(bytes).then(d => d.extract({ path: dest }));",
  "import { Extract as renamed } from 'unzipper'; renamed({ path: dest });",
  "const { Extract: renamed } = require('unzipper'); renamed({ path: dest });",
  "const renamed = require('unzipper/lib/extract'); renamed({ path: dest });",
  "const renamed = await import('unzipper'); renamed.Extract({ path: dest });",
  "export { Extract as renamed } from 'unzipper';",
  "import 'unzipper';",
  "const renamed = require('unzipper/lib/Open/directory');",
  "const load = require; const renamed = load('unzipper'); renamed.Extract({ path: dest });",
];
const surfaces = [
  'backend/src',
  'apps/portal/src',
  'apps/marketing/src',
  'packages/shared/src',
  'supabase/functions',
];

test('INV-SEC-067 rejects direct unzipper access across source surfaces, including aliases and subpaths', async () => {
  const scratch = await mkdtemp(path.join(root, 'scripts/.unzipper-rule-proof-'));
  try {
    // Exercise the exact production rule (including paths) without running
    // unrelated, expensive whole-program invariants on this hostile corpus.
    const contents = await readFile(config, 'utf8');
    const rule = contents.match(/ {2}- id: brightpath-no-direct-unzipper\b[\s\S]*?(?=\n {2}- id:|$)/);
    assert.ok(rule, 'unzipper reachability invariant must exist');
    const fixtureConfig = path.join(scratch, 'rule.yml');
    await writeFile(fixtureConfig, `rules:\n${rule[0]}\n`);
    for (const surface of surfaces) {
      const directory = path.join(scratch, surface);
      await mkdir(directory, { recursive: true });
      await Promise.all(
        sources.map((source, index) =>
          writeFile(path.join(directory, `hostile-${index}.ts`), source)
        )
      );
      await writeFile(
        path.join(directory, 'safe.ts'),
        "import { Workbook } from 'exceljs'; const workbook = new Workbook(); await workbook.xlsx.load(bytes);"
      );
    }
    const scan = spawnSync(
      'semgrep',
      [
        'scan',
        '--disable-version-check',
        '--no-git-ignore',
        '--experimental',
        '--project-root',
        scratch,
        '--config',
        fixtureConfig,
        '--metrics=off',
        '--quiet',
        '--json',
        '--jobs',
        '3',
        ...surfaces,
      ],
      { cwd: scratch, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 120000 }
    );
    if (scan.error) console.error(scan.stderr);
    assert.ifError(scan.error);
    assert.equal(scan.status, 0, scan.stderr);
    const report = JSON.parse(scan.stdout);
    assert.deepEqual(report.errors, []);
    const findings = report.results.filter((result) =>
      result.check_id.endsWith('brightpath-no-direct-unzipper')
    );
    for (const surface of surfaces) {
      for (let index = 0; index < sources.length; index++) {
        const target = `${surface}/hostile-${index}.ts`;
        assert.equal(
          findings.filter((result) => result.path === target).length,
          1,
          `missing extraction reachability guard: ${target}`
        );
      }
    }
    assert.equal(findings.length, sources.length * surfaces.length);
    assert.equal(
      findings.some((result) => result.path.endsWith('safe.ts')),
      false
    );
    console.log(
      `PASS unzipper reachability invariant: ${findings.length} hostile imports rejected; ${surfaces.length} in-memory ExcelJS consumers allowed`
    );
    const applicationScan = spawnSync(
      'semgrep',
      [
        'scan',
        '--disable-version-check',
        '--no-git-ignore',
        '--experimental',
        '--project-root',
        root,
        '--config',
        fixtureConfig,
        '--metrics=off',
        '--quiet',
        '--json',
        '--jobs',
        '3',
        ...surfaces,
      ],
      { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 120000 }
    );
    assert.ifError(applicationScan.error);
    assert.equal(applicationScan.status, 0, applicationScan.stderr);
    const applicationReport = JSON.parse(applicationScan.stdout);
    assert.deepEqual(applicationReport.errors, []);
    assert.deepEqual(applicationReport.results, [], 'application must not reach unzipper directly');
    const scanned = applicationReport.paths.scanned;
    for (const surface of surfaces) {
      assert.ok(
        scanned.some((file) => file.startsWith(`${surface}/`)),
        `unscanned source surface: ${surface}`
      );
    }
    console.log(
      `PASS unzipper application reachability: ${scanned.length} files scanned across ${surfaces.length} surfaces; direct imports=0`
    );
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
