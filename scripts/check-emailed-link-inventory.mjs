#!/usr/bin/env node
/** INV-SEC-185: source census only. Behaviour is exercised by the backend spec. */
import { readdirSync, readFileSync } from 'node:fs';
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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
