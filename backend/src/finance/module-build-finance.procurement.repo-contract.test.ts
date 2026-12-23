import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

/** Separate host collection: migration corpus is outside backend-only mount. */
const RUNNER = join(__dirname, 'procurement-governance.pglite-runner.mjs');

it('J109/J110 replay the chain and exercise the governed procurement lifecycle and readers', () => {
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
  for (const step of ['live school', 'cursor', 'constraints', 'history'])
    expect(output).toContain('J109/J110 ' + step + ': PASS');
  expect(output).toContain('J109 race: PASS');
}, 190_000);
