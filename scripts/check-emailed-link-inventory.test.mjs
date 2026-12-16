// INV-SEC-185: execute the census with missing, stale, repeated and misclassified fixtures.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  carriesSecret,
  census,
  entryKey,
  inventoryProblems,
  KNOWN_SITES,
  MIN_SOURCE_FILES,
  parseInventory,
  sitesIn,
} from './check-emailed-link-inventory.mjs';

const entry = {
  file: 'mail.template.ts',
  site: '${base}/login',
  class: 'NO_SECRET',
  reason: 'A public login page grants no authority.',
};
const key = entryKey(entry);
const literal = (entries) => `export const EMAILED_LINK_INVENTORY = ${JSON.stringify(entries)};`;

test('the real census finds known sites, has a nonempty corpus and matches the catalogue', () => {
  const result = census();
  assert.ok(result.files >= MIN_SOURCE_FILES);
  assert.ok(result.entries.length > 0);
  for (const site of KNOWN_SITES) assert.ok(result.found.includes(site));
  assert.deepEqual(result.problems, []);
});

test('an unlisted message site fails', () => {
  assert.deepEqual(inventoryProblems([key, 'new.ts::${origin}/login'], [entry]), [
    'unlisted: new.ts::${origin}/login',
  ]);
});

test('a site removed or renamed in production leaves a stale entry', () => {
  assert.deepEqual(inventoryProblems([], [entry]), [`stale: ${key}`]);
  assert.deepEqual(inventoryProblems(['mail.template.ts::${base}/signin'], [entry]), [
    'unlisted: mail.template.ts::${base}/signin',
    `stale: ${key}`,
  ]);
});

test('repeated entries fail even when the site exists', () => {
  assert.deepEqual(inventoryProblems([key], [entry, entry]), ['duplicate inventory entry']);
});

test('each entry needs a reason and a declared class', () => {
  assert.deepEqual(inventoryProblems([key], [{ ...entry, reason: 'short', class: 'UNPROVED' }]), [
    `invalid class: ${key}`,
    `missing reason: ${key}`,
  ]);
});

test('a new FINDING is refused while the acknowledged reset slot stays visible', () => {
  assert.deepEqual(inventoryProblems([key], [{ ...entry, class: 'FINDING' }]), [
    `new FINDING: ${key}`,
  ]);
  const acknowledged = {
    ...entry,
    file: 'communication/email/email-templates.service.ts',
    site: 'href={{resetUrl}}',
    class: 'FINDING',
  };
  assert.deepEqual(inventoryProblems([entryKey(acknowledged)], [acknowledged]), []);
});

test('credential syntax recognises queries, fragments and path segments without claiming runtime proof', () => {
  assert.equal(carriesSecret('${base}/reset?token=${t}'), true);
  assert.equal(carriesSecret('${base}/accept#t=${t}'), true);
  assert.equal(carriesSecret('${base}/files/${signedKey}/x'), true);
  assert.equal(carriesSecret('${base}/login'), false);
  assert.equal(carriesSecret("link_url='/hod'"), false);
  const leaking = { ...entry, site: '${base}/login?code=${code}' };
  assert.deepEqual(inventoryProblems([entryKey(leaking)], [leaking]), [
    `secret-shaped NO_SECRET: ${entryKey(leaking)}`,
  ]);
});

test('the scanner recognises its declared URL, anchor and notification shapes', () => {
  assert.deepEqual(
    sitesIn(
      'const url = `${origin}${path}#token=${token}`; <a href="${safeUrl}">; link_url: \'/hod\''
    ),
    ['${origin}${path}#token=${token}', 'href=${safeUrl}', "link_url='/hod'"]
  );
  assert.deepEqual(sitesIn('<a href="{{loginUrl}}">'), ['href={{loginUrl}}']);
});

test('the catalogue parser accepts literal entries and refuses missing or dynamic metadata', () => {
  assert.deepEqual(parseInventory(literal([entry])), [entry]);
  assert.throws(() => parseInventory(''), /must not be empty/);
  assert.throws(() => parseInventory(literal([])), /must not be empty/);
  assert.throws(
    () => parseInventory('const EMAILED_LINK_INVENTORY = getEntries();'),
    /literal array/
  );
  assert.throws(() => parseInventory('const EMAILED_LINK_INVENTORY = [entry];'), /literal object/);
  assert.throws(
    () => parseInventory('const EMAILED_LINK_INVENTORY = [{file: computed}];'),
    /literal strings/
  );
  assert.throws(() => parseInventory(literal([{ file: 'missing.ts' }])), /missing site/);
});

test('a missing or empty production tree fails closed instead of proving an empty inventory', () => {
  const root = mkdtempSync(join(tmpdir(), 'bp-link-census-'));
  try {
    assert.throws(() => census(root), /ENOENT/);
    mkdirSync(join(root, 'backend/src'), { recursive: true });
    assert.throws(() => census(root), /source census too small: 0/);
  } finally {
    rmdirSync(join(root, 'backend/src'));
    rmdirSync(join(root, 'backend'));
    rmdirSync(root);
  }
});
