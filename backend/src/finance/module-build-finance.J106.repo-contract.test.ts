import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

/**
 * J106 / decision page Q3: verify the existing parent-owned writers rather
 * than adding standalone invoice-line CRUD. This is a repository contract:
 * the child replays the real migration chain outside the backend-only mount.
 *
 * The deliberately narrow Prisma transport below executes the product's
 * parameterized guard SQL and translates its scalar/nested create payloads
 * into PGlite transactions. It is not Prisma-driver or multi-session proof.
 * Only prerequisite identities are fixtures; invoices and invoice_items are
 * created exclusively by the existing product helpers.
 */
const RUNNER = join(__dirname, 'module-build-finance.J106.pglite-runner.mjs');

it('J106 disproves the missing creator through parent callers, committed migrations and atomic write/read/retry/refusal', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(process.execPath, [RUNNER], {
    cwd: root,
    env: {
      ...process.env,
      DOTENV_CONFIG_PATH: '/dev/null',
      TS_NODE_PROJECT: resolve(root, 'backend/tsconfig.json'),
    },
    timeout: 240_000,
    maxBuffer: 4 * 1024 * 1024,
    encoding: 'utf8',
  });
  expect(output).toContain('failures=0');
  expect(output).toContain('J106 parent create/read: PASS');
  expect(output).toContain('J106 retry/conflict: PASS');
  expect(output).toContain('J106 scope/line guards: PASS');
  expect(output).toContain('J106 interrupted nested write: PASS');
  expect(output).toContain('J106 legacy parent create/replay: PASS');
  console.log(output.trim());
}, 260_000);
