#!/usr/bin/env node
/** INV-SEC-185: source census only. Behaviour is exercised by the backend spec. */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const MIN_SOURCE_FILES = 3000;
const INVENTORY = 'common/emailed-link-inventory.ts';
const SENDER =
  /\.(sendEmail|sendSMS|sendSms|sendLink|deliverLink|sendPush|sendTemplateEmail)\(|notifications\.create(Many)?\(/;
const RENDERER = /(\.template\.ts$|\/resolvers\/|\/email-templates\.service\.ts$)/;
const BUILT_URL = /`([^`]*?\$\{([^}]+)\}(?:\$\{[^}]+\})?[/?#][^`]*)`/g;
const LINK_BASE = /(origin|base|url|frontend|portal)/i;
const HREF = /href="(\$\{[^}]+\}|\{\{\s*\w+\s*\}\})"/g;
const LINK_URL = /link_url:\s*(['"`][^'"`]*['"`])/g;
const SECRET_PARAM = /[?&#](token|t|code|otp|key|sig|signature|secret|access_token|jwt)=/i;
const SECRET_SEGMENT =
  /\/(\$\{[^}]*(token|code|otp|key|sig|secret)[^}]*\}|(token|code|key|signature)\/)/i;
const CLASSES = new Set(['CEREMONY_LINK', 'INVITATION', 'NO_SECRET', 'FINDING']);
const ACKNOWLEDGED_FINDINGS = [
  'communication/email/email-templates.service.ts::href={{resetUrl}}',
  'communication/email/system-email/resolvers/signup-resume-link.template.ts::${admittedBase}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}',
  'communication/email/system-email/resolvers/signup-resume-link.template.ts::href=${safeResumeUrl}',
];
export const KNOWN_SITES = [
  'auth/web-ceremonies/recovery-ceremony.helper.ts::${this.deps.origin}${LINK_PATHS[purpose]}#token=${issued.token}',
  'identity/invitation-setup-link-delivery.adapter.ts::${origin}${INVITATION_SETUP_PATH}#t=${token}&purpose=setup',
];
export const entryKey = (entry) => `${entry.file}::${entry.site}`;

export function sourceFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(full));
    else if (
      entry.name.endsWith('.ts') &&
      !/\.(spec|test)\.ts$|spec-helper|fixture|\.d\.ts$/.test(entry.name)
    )
      files.push(full);
  }
  return files;
}

export function sitesIn(text) {
  const sites = [];
  for (const match of text.matchAll(BUILT_URL)) if (LINK_BASE.test(match[2])) sites.push(match[1]);
  for (const match of text.matchAll(HREF)) sites.push(`href=${match[1]}`);
  for (const match of text.matchAll(LINK_URL)) sites.push(`link_url=${match[1]}`);
  return sites;
}

export function carriesSecret(site) {
  return SECRET_PARAM.test(site) || SECRET_SEGMENT.test(site);
}

/** Parse the literal catalogue, never evaluate production TypeScript as a census. */
export function parseInventory(text) {
  const ast = ts.createSourceFile(INVENTORY, text, ts.ScriptTarget.Latest, true);
  let entries;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'EMAILED_LINK_INVENTORY') {
      if (!node.initializer || !ts.isArrayLiteralExpression(node.initializer))
        throw new Error('inventory must be a literal array');
      entries = node.initializer.elements.map((element) => {
        if (!ts.isObjectLiteralExpression(element))
          throw new Error('inventory entry must be a literal object');
        const entry = {};
        for (const property of element.properties) {
          if (!ts.isPropertyAssignment(property) || !ts.isStringLiteralLike(property.initializer))
            throw new Error('inventory fields must be literal strings');
          const name = property.name;
          if (!ts.isIdentifier(name) && !ts.isStringLiteralLike(name))
            throw new Error('inventory field names must be literal');
          if (Object.hasOwn(entry, name.text)) throw new Error('duplicate inventory field');
          entry[name.text] = property.initializer.text;
        }
        for (const field of ['file', 'site', 'class', 'reason'])
          if (typeof entry[field] !== 'string') throw new Error(`inventory entry missing ${field}`);
        return entry;
      });
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!entries?.length) throw new Error('inventory must not be empty');
  return entries;
}

export function inventoryProblems(found, entries) {
  const listed = entries.map(entryKey);
  const problems = [];
  for (const site of found) if (!listed.includes(site)) problems.push(`unlisted: ${site}`);
  for (const site of listed) if (!found.includes(site)) problems.push(`stale: ${site}`);
  if (new Set(listed).size !== listed.length) problems.push('duplicate inventory entry');
  for (const entry of entries) {
    const key = entryKey(entry);
    if (!CLASSES.has(entry.class)) problems.push(`invalid class: ${key}`);
    if (entry.reason.trim().length < 20) problems.push(`missing reason: ${key}`);
    // A syntax warning, not a proof that the produced message has no secret.
    if (entry.class === 'NO_SECRET' && carriesSecret(entry.site))
      problems.push(`secret-shaped NO_SECRET: ${key}`);
    if (entry.class === 'FINDING' && !ACKNOWLEDGED_FINDINGS.includes(key))
      problems.push(`new FINDING: ${key}`);
  }
  return problems;
}

export function census(root = ROOT) {
  const src = join(root, 'backend/src');
  const files = sourceFiles(src);
  if (files.length < MIN_SOURCE_FILES)
    throw new Error(`backend source census too small: ${files.length} (floor ${MIN_SOURCE_FILES})`);
  const found = [];
  for (const full of files) {
    const file = relative(src, full).split('\\').join('/');
    const text = readFileSync(full, 'utf8');
    if (!SENDER.test(text) && !RENDERER.test(`/${file}`)) continue;
    for (const site of sitesIn(text)) found.push(`${file}::${site}`);
  }
  const entries = parseInventory(readFileSync(join(src, INVENTORY), 'utf8'));
  const problems = inventoryProblems(found, entries);
  for (const site of KNOWN_SITES)
    if (!found.includes(site)) problems.push(`known site missing: ${site}`);
  return { files: files.length, found: found.sort(), entries, problems };
}

let SELFTEST_CASES = 0;

/** Hostile cases (INV-VERIFY-001): each detector must fire, and clean inputs must pass. */
export function selftest() {
  const failures = [];
  SELFTEST_CASES = 0;
  const expect = (name, check) => {
    SELFTEST_CASES += 1;
    try {
      if (!check()) failures.push(name);
    } catch {
      failures.push(name);
    }
  };
  const throwsLike = (fn, pattern) => {
    try {
      fn();
      return false;
    } catch (error) {
      return pattern.test(error.message);
    }
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ok = {
    file: 'mail.template.ts',
    site: '${base}/login',
    class: 'NO_SECRET',
    reason: 'A public login page grants no authority.',
  };
  const okKey = entryKey(ok);
  const literal = (entries) => `export const EMAILED_LINK_INVENTORY = ${JSON.stringify(entries)};`;

  expect('a built URL on a link base is a site', () =>
    same(sitesIn('const u = `${origin}${path}#token=${token}`;'), [
      '${origin}${path}#token=${token}',
    ])
  );
  expect('a built URL on a non-link base is not a site', () =>
    same(sitesIn('const k = `${tenantId}/files/${id}`;'), [])
  );
  expect('a template href is a site', () =>
    same(sitesIn('<a href="${safeUrl}">'), ['href=${safeUrl}'])
  );
  expect('a handlebars href is a site', () =>
    same(sitesIn('<a href="{{ loginUrl }}">'), ['href={{ loginUrl }}'])
  );
  expect('a notification link_url is a site', () =>
    same(sitesIn("link_url: '/hod'"), ["link_url='/hod'"])
  );
  expect('a token query is secret-shaped', () => carriesSecret('${base}/reset?token=${t}'));
  expect('a fragment credential is secret-shaped', () => carriesSecret('${base}/accept#t=${t}'));
  expect('a key path segment is secret-shaped', () =>
    carriesSecret('${base}/files/${signedKey}/x')
  );
  expect('a literal token path segment is secret-shaped', () => carriesSecret('${base}/token/abc'));
  expect('a public login path is not secret-shaped', () => !carriesSecret('${base}/login'));
  expect('an unlisted site is a problem', () =>
    same(inventoryProblems([okKey, 'new.ts::${origin}/login'], [ok]), [
      'unlisted: new.ts::${origin}/login',
    ])
  );
  expect('a stale entry is a problem', () =>
    same(inventoryProblems([], [ok]), [`stale: ${okKey}`])
  );
  expect('a duplicate entry is a problem', () =>
    same(inventoryProblems([okKey], [ok, ok]), ['duplicate inventory entry'])
  );
  expect('an undeclared class and a short reason are problems', () =>
    same(inventoryProblems([okKey], [{ ...ok, class: 'UNPROVED', reason: 'short' }]), [
      `invalid class: ${okKey}`,
      `missing reason: ${okKey}`,
    ])
  );
  const leaking = { ...ok, site: '${base}/login?code=${code}' };
  expect('a secret-shaped NO_SECRET is a problem', () =>
    same(inventoryProblems([entryKey(leaking)], [leaking]), [
      `secret-shaped NO_SECRET: ${entryKey(leaking)}`,
    ])
  );
  expect('a new FINDING is a problem', () =>
    same(inventoryProblems([okKey], [{ ...ok, class: 'FINDING' }]), [`new FINDING: ${okKey}`])
  );
  const acknowledged = {
    ...ok,
    file: 'communication/email/email-templates.service.ts',
    site: 'href={{resetUrl}}',
    class: 'FINDING',
  };
  expect('an acknowledged FINDING is clean', () =>
    same(inventoryProblems([entryKey(acknowledged)], [acknowledged]), [])
  );
  expect('a matching listed site is clean', () => same(inventoryProblems([okKey], [ok]), []));
  expect('a literal inventory parses', () => same(parseInventory(literal([ok])), [ok]));
  expect('an empty inventory is refused', () =>
    throwsLike(() => parseInventory(literal([])), /must not be empty/)
  );
  expect('a dynamic inventory is refused', () =>
    throwsLike(
      () => parseInventory('const EMAILED_LINK_INVENTORY = getEntries();'),
      /literal array/
    )
  );
  expect('a non-object inventory entry is refused', () =>
    throwsLike(() => parseInventory('const EMAILED_LINK_INVENTORY = [entry];'), /literal object/)
  );
  expect('a computed inventory field is refused', () =>
    throwsLike(
      () => parseInventory('const EMAILED_LINK_INVENTORY = [{file: computed}];'),
      /literal strings/
    )
  );
  expect('a repeated inventory field is refused', () =>
    throwsLike(
      () => parseInventory("const EMAILED_LINK_INVENTORY = [{file: 'a', file: 'b'}];"),
      /duplicate inventory field/
    )
  );
  expect('an inventory entry missing metadata is refused', () =>
    throwsLike(() => parseInventory(literal([{ file: 'missing.ts' }])), /missing site/)
  );

  const root = mkdtempSync(join(tmpdir(), 'bp-link-census-selftest-'));
  try {
    expect('a missing source tree fails closed', () => throwsLike(() => census(root), /ENOENT/));
    const src = join(root, 'backend/src');
    mkdirSync(join(src, 'common'), { recursive: true });
    expect('an empty source tree fails the floor', () =>
      throwsLike(() => census(root), /source census too small: 0/)
    );
    const sender = 'mail/sender.ts';
    const senderSite = '${origin}/invite?token=${token}';
    mkdirSync(join(src, 'mail'), { recursive: true });
    writeFileSync(join(src, sender), `this.mailer.sendEmail(\`${senderSite}\`);\n`);
    writeFileSync(join(src, 'mail/quiet.ts'), 'const u = `${origin}/login?code=${code}`;\n');
    writeFileSync(
      join(src, INVENTORY),
      literal([
        {
          file: sender,
          site: senderSite,
          class: 'INVITATION',
          reason: 'Synthetic selftest invitation.',
        },
      ])
    );
    for (let i = 0; i < MIN_SOURCE_FILES; i += 1) writeFileSync(join(src, `filler-${i}.ts`), '');
    const result = census(root);
    expect('the census finds a site in a sender file', () =>
      result.found.includes(`${sender}::${senderSite}`)
    );
    expect(
      'the census ignores a URL outside sender or renderer files',
      () => !result.found.some((site) => site.startsWith('mail/quiet.ts::'))
    );
    expect(
      'the census reports each missing known site',
      () =>
        KNOWN_SITES.every((site) => result.problems.includes(`known site missing: ${site}`)) &&
        result.problems.length === KNOWN_SITES.length
    );
  } catch {
    failures.push('the census fixture tree could be classified');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  return failures;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`emailed-link-inventory: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log(`emailed-link-inventory: SELFTEST PASS ${SELFTEST_CASES} hostile cases classified`);
    process.exit(0);
  }
  try {
    const result = census();
    for (const problem of result.problems) console.error(problem);
    console.log(
      `${result.problems.length ? 'FAIL' : 'PASS'}: INV-SEC-185 message-link census (${result.files} source files, ${result.found.length} sites, ${result.problems.length} problems)`
    );
    if (result.problems.length) process.exitCode = 1;
  } catch (error) {
    console.error(`FAIL: INV-SEC-185 message-link census: ${error.message}`);
    process.exitCode = 1;
  }
}
