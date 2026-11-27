// INV-SEC-054: the readiness scans must treat the telemetry-off state (no
// portal Sentry file) as a pass and must never recommend setting up Sentry.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const scriptsDir = resolve(dirname(fileURLToPath(import.meta.url)));

for (const scanName of [
  'cto-production-readiness-scan.js',
  'cto-production-readiness-scan-fast.js',
]) {
  test(`${scanName} reports telemetry off and never recommends Sentry (INV-SEC-054)`, async () => {
    // The scans write docs/ under their parent directory, so run a copy in a
    // throwaway tree that has no src/lib/monitoring/sentry.ts.
    const root = await mkdtemp(join(tmpdir(), 'bp-cto-scan-'));
    try {
      await mkdir(join(root, 'scripts'));
      await mkdir(join(root, 'docs'));
      await copyFile(join(scriptsDir, scanName), join(root, 'scripts', scanName));

      const { stdout } = await execFileAsync(
        process.execPath,
        [join(root, 'scripts', scanName)],
        { cwd: root, timeout: 240000, maxBuffer: 16 * 1024 * 1024 },
      ).catch((error) => error);

      assert.doesNotMatch(stdout, /Set up error tracking/);
      assert.doesNotMatch(stdout, /Error tracking not configured/);

      // The per-check message is only written to the JSON report, not stdout.
      const report = JSON.parse(
        await readFile(join(root, 'docs', 'CTO_PRODUCTION_READINESS_REPORT.json'), 'utf8'),
      );
      const errorTracking = report.categories.operations.checks.errorTracking;
      assert.equal(errorTracking.status, 'pass');
      assert.match(errorTracking.message, /Browser telemetry off \(INV-SEC-054\)/);
      assert.doesNotMatch(JSON.stringify(report), /Set up error tracking/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
}
