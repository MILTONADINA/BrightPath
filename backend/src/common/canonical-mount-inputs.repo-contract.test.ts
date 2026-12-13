import { execFileSync } from 'node:child_process';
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
    'PASS: 19 backend Jest inputs match their canonical sources',
  );
});
