import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const guard = resolve(dirname(fileURLToPath(import.meta.url)), 'check-react-router-rsc-exposure.mjs');

async function fixture(source, dependencies = { 'react-router-dom': '7.18.2' }) {
  const root = await mkdtemp(resolve(tmpdir(), 'brightpath-rsc-guard-'));
  const portal = resolve(root, 'apps/portal');
  await mkdir(resolve(portal, 'src'), { recursive: true });
  await writeFile(resolve(portal, 'package.json'), JSON.stringify({ dependencies }));
  await writeFile(resolve(portal, 'vite.config.ts'), 'export default {};\n');
  await writeFile(resolve(portal, 'src/App.tsx'), source);
  return spawnSync(process.execPath, [guard, root], { encoding: 'utf8' });
}

test('accepts the portal declarative SPA router surface', async () => {
  const result = await fixture("import { BrowserRouter } from 'react-router-dom';\n");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS: GHSA-qwww-vcr4-c8h2 applicability guard/);
});

test('rejects an affected unstable React Router RSC API', async () => {
  const result = await fixture(
    "import { unstable_matchRSCServerRequest } from 'react-router';\n"
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /React Router unstable RSC API/);
});

test('rejects a React Server Components runtime dependency', async () => {
  const result = await fixture('export {};\n', {
    'react-router-dom': '7.18.2',
    'react-server-dom-webpack': '19.2.7',
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /RSC runtime dependency react-server-dom-webpack/);
});
