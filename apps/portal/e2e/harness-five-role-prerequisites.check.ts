import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const portalDir = fileURLToPath(new URL('../', import.meta.url));
const code = (file: string): string =>
  readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
const dashboard = code('e2e/multi-role-dashboard.spec.ts');

/** Inject source into the real four checks, without importing Playwright or credentials. */
function runPrerequisites(source: string): { status: number | null; output: string } {
  const sources = Object.fromEntries(
    [
      'e2e/student-enrollment.spec.ts',
      'e2e/auth.fixture.ts',
      'playwright.config.ts',
      'vite.config.ts',
    ].map((file) => [file, code(file)])
  );
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '--test-reporter=tap',
      '--eval',
      `import { checkFiveRolePrerequisites } from './e2e/harness-five-role-prerequisites.ts';
     const sources = ${JSON.stringify({ ...sources, 'e2e/multi-role-dashboard.spec.ts': source })};
     checkFiveRolePrerequisites((file) => {
       if (!(file in sources)) throw new Error('Unexpected source: ' + file);
       return sources[file];
     });`,
    ],
    {
      cwd: portalDir,
      env: Object.fromEntries(
        Object.entries(process.env).filter(([key]) => key !== 'NODE_TEST_CONTEXT')
      ),
      encoding: 'utf8',
      timeout: 20_000,
    }
  );
  assert.ifError(result.error);
  assert.equal(result.signal, null, 'checks must finish, not be terminated');
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function rejects(source: string, disposition: 'D1' | 'D2'): void {
  assert.notEqual(source, dashboard, 'the mutation must change the source');
  const result = runPrerequisites(source);
  assert.notEqual(result.status, 0, `the real checks accepted the mutation:\n${result.output}`);
  assert.match(result.output, new RegExp(`not ok \\d+ - ${disposition}:`));
}

describe('five-role prerequisite checks reject verifier probes (INV-VERIFY-075/085)', () => {
  it('accepts the unmodified dashboard source', () => {
    const result = runPrerequisites(dashboard);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /# pass 4\b/);
    assert.match(result.output, /# fail 0\b/);
  });

  for (const principal of ['teacher', 'finance'] as const) {
    for (const target of ['fixture and call', 'fixture only', 'call only']) {
      it(`rejects ${principal} using adminPage in its ${target}`, () => {
        let source = dashboard;
        if (target !== 'call only') {
          source = source.replace(`async ({ ${principal}Page })`, 'async ({ adminPage })');
        }
        if (target !== 'fixture only') {
          source = source.replace(
            `assertDashboard(${principal}Page,`,
            'assertDashboard(adminPage,'
          );
        }
        rejects(source, 'D1');
      });
    }
  }

  it('rejects reversed production/development ternary arms', () => {
    rejects(
      dashboard.replace(
        "? 'production'\n    : 'development'",
        "? 'development'\n    : 'production'"
      ),
      'D2'
    );
  });

  it('rejects requiring both build flags instead of either', () => {
    rejects(
      dashboard.replace(
        "=== 'true' || process.env.E2E_REQUIRE_SERVICE_WORKER",
        "=== 'true' && process.env.E2E_REQUIRE_SERVICE_WORKER"
      ),
      'D2'
    );
  });

  it('the standard roles lint command explicitly selects the prerequisite helper', () => {
    const scripts = (
      JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
        scripts: Record<string, string>;
      }
    ).scripts;
    assert.ok(
      scripts['e2e:roles:lint'].split(/\s+/).includes('e2e/harness-five-role-prerequisites.ts')
    );
  });
});
