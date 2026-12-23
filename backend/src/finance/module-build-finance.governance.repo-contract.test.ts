import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

/** Separate host collection: migration corpus is outside backend-only mount. */
const RUNNER = join(__dirname, 'finance-governance.pglite-runner.mjs');

it('J175/J196 replay the chain and exercise real policy, fund and provider writers', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(process.execPath, [RUNNER], {
    cwd: root,
    env: {
      ...process.env,
      DOTENV_CONFIG_PATH: '/dev/null',
      TS_NODE_PROJECT: resolve(root, 'backend/tsconfig.json'),
    },
    encoding: 'utf8',
    timeout: 180_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  process.stdout.write(output);
  expect(output).toContain('J175/J196 constraints: PASS');
  expect(output).toContain('J175/J196 reading drafts: PASS');
  expect(output).toContain('J175/J196 recovery: PASS');
  expect(output).toContain('J175/J196 grants: PASS');
  expect(output).toContain('J175/J196 scope: PASS');
  expect(output).toContain('J175/J196 twin funds: PASS');
  expect(output).toContain('J175/J196 school grant listing: PASS');
}, 190_000);
