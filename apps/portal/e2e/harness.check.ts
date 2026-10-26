import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

/**
 * The wiring around the role suite: the main Playwright config must leave it
 * alone, its own config must find it, and the offline checks must be reachable
 * from the scripts that people run. These have no database or browser.
 */
const e2eDir = path.dirname(fileURLToPath(import.meta.url));
const portalDir = path.dirname(e2eDir);
const read = (p: string): string => readFileSync(path.join(portalDir, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

function checkFiles(dir: string): string[] {
  return readdirSync(path.join(e2eDir, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : checkFiles(rel);
    return entry.name.endsWith('.check.ts') ? [rel] : [];
  });
}

describe('the role suite is kept apart from the default suite', () => {
  it('playwright.config.ts ignores roles/** and playwright.roles.config.ts runs only e2e/roles', () => {
    assert.match(read('playwright.config.ts'), /testIgnore:\s*\[[^\]]*'roles\/\*\*'/);
    assert.match(read('playwright.roles.config.ts'), /testDir:\s*'\.\/e2e\/roles'/);
    assert.match(read('playwright.roles.config.ts'), /forbidOnly:\s*true/);
  });
  it('run-roles.ts seeds, then runs Playwright with the roles config', () => {
    const run = read('e2e/run-roles.ts');
    assert.match(run, /'--config', 'playwright\.roles\.config\.ts'/);
    assert.ok(run.indexOf('await seedRoles()') < run.indexOf("'playwright', 'test'"), 'seed runs before Playwright');
  });
  it('the README counts the spec files that exist', () => {
    const specs = readdirSync(path.join(e2eDir, 'roles')).filter((f) => f.endsWith('.spec.ts'));
    const readme = read('e2e/roles/README.md');
    assert.ok(readme.includes(`${specs.length} spec files`), `README names ${specs.length} spec files`);
    for (const spec of specs) assert.ok(readme.includes(spec), `README names ${spec}`);
  });
});

describe('the offline checks cannot be forgotten', () => {
  it('e2e:roles:check lists every *.check.ts of the harness', () => {
    const listed = scripts['e2e:roles:check'] ?? '';
    const harness = [...checkFiles('roles'), ...checkFiles('seed'), 'global-setup.check.ts', 'harness.check.ts'];
    for (const file of harness) assert.ok(listed.includes(`e2e/${file}`), `e2e:roles:check runs ${file}`);
  });
  it('e2e:roles runs e2e:roles:verify before it seeds anything', () => {
    assert.match(scripts['e2e:roles'] ?? '', /^pnpm run e2e:roles:verify && tsx e2e\/run-roles\.ts$/);
  });
  it('the role typecheck does not cover the unrelated specs of e2e/', () => {
    const tsconfig = JSON.parse(read('e2e/tsconfig.roles.json')) as { include: string[] };
    assert.ok(!tsconfig.include.some((g) => g === './**/*.ts' || g === '**/*.ts'), 'no whole-directory glob');
    for (const g of ['./roles/**/*.ts', './seed/**/*.ts']) assert.ok(tsconfig.include.includes(g), g);
  });
});
