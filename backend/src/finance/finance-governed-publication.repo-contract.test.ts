import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

/** Separate host collection: migration corpus is outside backend-only mount. */
const RUNNER = join(
  __dirname,
  'finance-governed-publication.pglite-runner.mjs',
);

function publishThroughRoute(item: 'J175' | 'J196'): string {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(process.execPath, [RUNNER, item], {
    cwd: join(root, 'backend'),
    env: {
      ...process.env,
      DOTENV_CONFIG_PATH: '/dev/null',
      TS_NODE_PROJECT: join(root, 'backend/tsconfig.json'),
    },
    encoding: 'utf8',
    timeout: 180_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  process.stdout.write(output);
  return output;
}

it('J175 FR-035-AC-1/AC-2 publishes a restricted fund through the route for a stored school grant', () => {
  expect(publishThroughRoute('J175')).toContain('J175 route publication: PASS');
}, 190_000);

it('J196 FR-035-AC-1/AC-2 publishes a provider operation decision through the route for a stored school grant', () => {
  expect(publishThroughRoute('J196')).toContain('J196 route publication: PASS');
}, 190_000);
