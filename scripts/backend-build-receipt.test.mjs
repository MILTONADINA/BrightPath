import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

const script = new URL('./retain-backend-build-receipt.mjs', import.meta.url);
const sha256 = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const git = (root, ...args) => execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], { encoding: 'utf8' }).trim();
const catalogueText = '{"operations":[]}\n';

function fixture({ distCatalogueSha }) {
  const root = mkdtempSync(join(tmpdir(), 'bp-build-receipt-'));
  git(root, 'init');
  mkdirSync(join(root, 'backend'), { recursive: true });
  writeFileSync(join(root, 'backend/operation-catalogue.json'), catalogueText);
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'fixture');
  mkdirSync(join(root, 'backend/dist'), { recursive: true });
  writeFileSync(join(root, 'backend/dist/main.js'), 'exports.live = true;\n');
  writeFileSync(join(root, 'backend/dist/operation-catalogue.build.json'), JSON.stringify({ catalogue_digest: `sha256:${'a'.repeat(64)}`, catalogue_sha256: distCatalogueSha, catalogue_count: 3, built_route_count: 2 }));
  return root;
}

test('refuses a dist whose catalogue is not the catalogue committed at HEAD and retains nothing', () => {
  const root = fixture({ distCatalogueSha: sha256('stale catalogue') });
  assert.throws(() => execFileSync(process.execPath, [script.pathname, root], { stdio: 'pipe' }), /stale build output/);
  assert.equal(existsSync(join(root, '.git/backend-build-receipt')), false);
});

test('retains exact build bytes and commit-bound digests under the git directory', () => {
  const root = fixture({ distCatalogueSha: sha256(catalogueText) });
  execFileSync(process.execPath, [script.pathname, root]);
  const receipt = JSON.parse(readFileSync(join(root, '.git/backend-build-receipt/receipt.json')));
  assert.equal(receipt.commit, execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim());
  assert.equal(receipt.head_catalogue_sha256, sha256(catalogueText));
  assert.equal(receipt.catalogue_count, 3);
  assert.equal(receipt.built_route_count, 2);
  assert.match(receipt.artifact_digest, /^sha256:[a-f0-9]{64}$/);
  assert.match(receipt.catalogue_sha256, /^sha256:[a-f0-9]{64}$/);
  assert.equal(receipt.catalogue_sha256, sha256(readFileSync(join(root, 'backend/dist/operation-catalogue.build.json'))));
  assert.equal(receipt.artifact_digest, sha256(JSON.stringify(receipt.files)));
  assert.equal(receipt.files.find((file) => file.path === 'main.js').digest, sha256('exports.live = true;\n'));
  assert.equal(receipt.catalogue_digest, `sha256:${'a'.repeat(64)}`);
  assert.equal(readFileSync(join(root, '.git/backend-build-receipt/dist/main.js'), 'utf8'), 'exports.live = true;\n');
  writeFileSync(join(root, 'backend/dist/main.js'), 'changed');
  assert.equal(readFileSync(join(root, '.git/backend-build-receipt/dist/main.js'), 'utf8'), 'exports.live = true;\n');
});
