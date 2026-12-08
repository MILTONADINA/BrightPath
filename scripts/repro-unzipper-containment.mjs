import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Upstream report reproducer, NOT a passing BrightPath regression suite.
// Expected on 0.12.4: both containment assertions FAIL. Keep these assertions
// intact for reporting/retesting the upstream fix. Application non-reachability
// is guarded independently by brightpath-no-direct-unzipper and consumer tests.
// Exercise the exact unzipper instance reached through ExcelJS, not a separately
// installed dependency or the advisory's version metadata.
const root = fileURLToPath(new URL('../', import.meta.url));
const backendRequire = createRequire(path.join(root, 'backend/package.json'));
const excelRequire = createRequire(backendRequire.resolve('exceljs'));
const unzipper = excelRequire('unzipper');
const JSZip = excelRequire('jszip');

for (const api of ['Extract', 'Open.extract']) {
  test(`${api} blocks sibling-prefix zip-slip and preserves normal extraction`, async () => {
    const scratch = await mkdtemp(path.join(root, 'scripts/.unzipper-proof-'));
    const destination = path.join(scratch, 'dest');
    try {
      await mkdir(destination);
      const zip = new JSZip();
      zip.file('nested/safe.txt', 'safe');
      zip.file('../dest-evil/escaped.txt', 'sibling-prefix traversal');
      const buffer = await zip.generateAsync({ type: 'nodebuffer' });
      if (api === 'Extract') {
        await Readable.from([buffer])
          .pipe(unzipper.Extract({ path: destination }))
          .promise();
      } else {
        const directory = await unzipper.Open.buffer(buffer);
        await directory.extract({ path: destination });
      }
      assert.equal(
        await readFile(path.join(destination, 'nested/safe.txt'), 'utf8'),
        'safe',
        `${api}: normal nested entries must still extract`
      );
      assert.equal(
        existsSync(path.join(scratch, 'dest-evil/escaped.txt')),
        false,
        `${api}: sibling-prefix archive entry escaped the extraction root`
      );
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });
}
