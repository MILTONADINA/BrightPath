import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** INV-VERIFY-097: gate [84] runs this outside the backend-only mount. */
it('keeps every vendored canonical-mount input byte-identical to its source', () => {
  const output = execFileSync(
    process.execPath,
    [
      resolve(__dirname, '../../../scripts/vendor-backend-jest-inputs.mjs'),
      '--check',
    ],
    { encoding: 'utf8' },
  );
  expect(output.trim()).toBe(
    'PASS: 24 backend Jest inputs match their canonical sources',
  );
  const root = resolve(__dirname, '../../..');
  const inputs: unknown = JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "import { INPUTS } from './scripts/vendor-backend-jest-inputs.mjs'; process.stdout.write(JSON.stringify(INPUTS));",
      ],
      { cwd: root, encoding: 'utf8' },
    ),
  );
  expect(inputs).toHaveLength(24);
  if (!Array.isArray(inputs)) throw new Error('Invalid canonical-mount inputs');
  for (const input of inputs) {
    if (typeof input !== 'string') throw new Error('Invalid input path');
    expect(
      readFileSync(
        resolve(root, 'backend/test/fixtures/canonical-mount', input),
      ),
    ).toEqual(readFileSync(resolve(root, input)));
  }
});
