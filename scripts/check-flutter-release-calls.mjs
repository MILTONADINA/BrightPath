#!/usr/bin/env node
// INV-SEC-259: source-bound native call census; listing is never activation.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadCatalogueEntries } from './check-release-catalogue.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = 'docs/security/inventories/flutter-release-calls';
const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

function files(root) {
  const out = [];
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) out.push(...files(join(root, entry.name)));
    else if (entry.name.endsWith('.dart')) out.push(join(root, entry.name));
  }
  return out;
}

// Tokenize before interpreting: comments/navigation text never become calls.
// Interpolations are opaque path segments, not evaluated Dart expressions.
export function tokens(source) {
  let line = 1;
  let offset = 0;
  const out = [];
  for (const match of source.matchAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|r?'(?:\\.|[^'\\])*'|r?"(?:\\.|[^"\\])*"|[A-Za-z_$][\w$]*|[^\s]/g)) {
    line += (source.slice(offset, match.index).match(/\n/g) ?? []).length;
    if (!match[0].startsWith('//') && !match[0].startsWith('/*')) out.push({ text: match[0], line });
    line += (match[0].match(/\n/g) ?? []).length;
    offset = match.index + match[0].length;
  }
  return out;
}

function literal(text) {
  return /^r?['"]/.test(text) ? text.replace(/^r?['"]|['"]$/g, '') : null;
}

export function canonicalPath(path) {
  const value = path.replace(/\$\{[^}]*\}|\$[A-Za-z_]\w*|\{[^}]+\}/g, ':parameter');
  return '/api/v1/' + value.replace(/^\/api\/v1\/?|^\//, '').split('?')[0];
}
const shape = (path) => canonicalPath(path).replace(/:[^/]+/g, ':parameter');

export function generatedOperations(source) {
  const out = [];
  const pattern = /Future<Response<[\s\S]*?>>\s+(\w+)\(\{[\s\S]*?\}\) async \{\s+(?:final|const) _path = r?'([^']+)'[\s\S]*?method: r?'([A-Z]+)'/g;
  for (const match of source.matchAll(pattern)) {
    out.push({ operation: match[1], method: match[3], path: canonicalPath(match[2]) });
  }
  if ((source.match(/\}\) async \{/g) ?? []).length !== out.length) {
    throw new Error('Unrecognized generated Dart operation shape');
  }
  return out;
}

export function sourceCalls(source) {
  const ts = tokens(source);
  const constants = new Map();
  for (let i = 0; i < ts.length - 2; i++) {
    if (ts[i + 1].text === '=' && literal(ts[i + 2].text)?.startsWith('/')) {
      constants.set(ts[i].text, literal(ts[i + 2].text));
    }
  }
  const calls = [];
  const adapters = [];
  for (let i = 0; i < ts.length - 2; i++) {
    const name = ts[i].text;
    const normalized = name.replace(/^_/, '').replace(/^api/i, '').toUpperCase();
    const history = name === 'fetchAllGradeHistoryPages';
    if (!METHODS.has(normalized) && !history) continue;
    let next = i + 1;
    if (ts[next]?.text === '<') {
      let depth = 1;
      while (++next < ts.length && depth) {
        if (ts[next].text === '<') depth++;
        if (ts[next].text === '>') depth--;
      }
    }
    if (ts[next]?.text !== '(') continue;
    const arg = ts[next + (history ? 3 : 1)];
    if (!arg) continue;
    const path = literal(arg.text) ?? constants.get(arg.text);
    if (path?.startsWith('/')) {
      calls.push({ method: history ? 'GET' : normalized, path: canonicalPath(path), line: ts[i].line });
    } else if (arg.text === 'path') {
      // Transparent ApiClient / injected HTTP callback adapters; their literal
      // callers are scanned too. Keep every adapter site visible in the report.
      adapters.push({ line: ts[i].line, expression: name + '(' + arg.text + ')' });
    } else if (METHODS.has(normalized) && ts[i - 1]?.text === '.' &&
        /^(?:_?api(?:Client)?|_?client|_?dio)$/.test(ts[i - 2]?.text ?? '') &&
        arg.text !== 'String') {
      throw new Error(`Unresolved HTTP path at line ${ts[i].line}: ${arg.text}`);
    }
  }
  // This helper constructs the status read used by intent reconciliation.
  for (const match of source.matchAll(/String statusPath\(\) => '([^']+)'/g)) {
    calls.push({ method: 'GET', path: canonicalPath(match[1]), line: source.slice(0, match.index).split('\n').length });
  }
  return { calls, adapters };
}

// INV-SEC-257: the census reads the one installed set from the adapter itself,
// so no second list can drift from it. Anything but string literals refuses.
export function installedNativeOperations(source, ts) {
  const file = ts.createSourceFile('native-execution-policy.ts', source, ts.ScriptTarget.ES2020, true);
  const declaration = file.statements.filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((node) => node.name.getText(file) === 'NATIVE_V1_OPERATION_IDS');
  const values = declaration?.initializer?.arguments?.[0];
  if (!values || !ts.isArrayLiteralExpression(values) || !values.elements.length ||
      !values.elements.every(ts.isStringLiteral)) {
    throw new Error('NATIVE_V1_OPERATION_IDS must be a non-empty set of string literals');
  }
  return new Set(values.elements.map((element) => element.text));
}

export function joinCalls(calls, catalogue, inventory, installed) {
  const rows = new Map();
  for (const call of calls) {
    const matches = inventory.filter((entry) => entry.id.startsWith(`backend:${call.method} `) &&
      shape(entry.id.slice(entry.id.indexOf(' ') + 1)) === shape(call.path));
    if (matches.length > 1) throw new Error(`Ambiguous native binding: ${call.method} ${call.path}`);
    const binding = matches[0]?.id.slice('backend:'.length) ?? `${call.method} ${call.path}`;
    const entries = catalogue.filter((entry) => entry.binding === binding);
    if (entries.length > 1) throw new Error(`Duplicate release binding: ${binding}`);
    const entry = entries[0];
    const existing = rows.get(binding);
    const source = { file: call.file, line: call.line, feature: call.feature, transport: call.transport, operation: call.operation };
    if (existing) existing.sources.push(source);
    else rows.set(binding, {
      binding,
      operation: `backend:${binding}`,
      catalogue_operation_id: entry?.catalogue_operation_id ?? null,
      catalogued: !!entry,
      operation_class: entry?.operation_class ?? null,
      verdict: !entry ? 'REFUSED_UNCATALOGUED' :
        entry.operation_class !== 'BUSINESS_HTTP' ? 'REFUSED_UNMODELLED_CLASS' :
        installed.has(`backend:${binding}`) ? 'PROFILE_REQUIRED' : 'REFUSED_NOT_INSTALLED_NATIVE',
      sources: [source],
    });
  }
  return [...rows.values()].sort((a, b) => a.binding.localeCompare(b.binding));
}

export function census(root = ROOT) {
  const app = files(join(root, 'apps/flutter/lib')).map((file) => {
    const source = readFileSync(file, 'utf8');
    return { file: relative(root, file), source, tokens: tokens(source) };
  });
  if (app.length < 500) throw new Error('Flutter call census underscanned apps/flutter/lib (floor 500)');
  const calls = [];
  const adapters = [];
  const generatedFiles = files(join(root, 'packages/dart-sdk/mobile/lib/src/api'));
  if (generatedFiles.length < 4) throw new Error('Flutter call census underscanned mobile API sources (floor 4)');
  for (const file of generatedFiles) {
    for (const operation of generatedOperations(readFileSync(file, 'utf8'))) {
      for (const unit of app) {
        for (const token of unit.tokens.filter((token) => token.text === operation.operation)) {
          calls.push({ ...operation, file: unit.file, line: token.line, feature: feature(unit.file), transport: 'GENERATED' });
        }
      }
    }
  }
  for (const unit of app) {
    const found = sourceCalls(unit.source);
    calls.push(...found.calls.map((call) => ({ ...call, file: unit.file, feature: feature(unit.file), transport: 'RAW_OR_DELEGATED', operation: null })));
    adapters.push(...found.adapters.map((site) => ({ file: unit.file, ...site })));
  }
  const catalogue = loadCatalogueEntries(join(root, 'backend/src/release-catalogue/release-catalogue.entries.ts'), root);
  const inventory = JSON.parse(readFileSync(join(root, 'backend/operation-catalogue.json'), 'utf8')).operations;
  const installed = installedNativeOperations(
    readFileSync(join(root, 'backend/src/release-authority/native-execution-policy.helper.ts'), 'utf8'),
    createRequire(join(root, 'backend/package.json'))('typescript'),
  );
  const operations = joinCalls(calls, catalogue, inventory, installed);
  const purposeSource = readFileSync(join(root, 'backend/src/auth/web-credentials/elevation-purpose-routes.ts'), 'utf8');
  const unavailable = [...purposeSource.matchAll(/(\w+Controller): Object\.freeze\(\{([\s\S]*?)\}\)/g)]
    .flatMap((match) => [...match[2].matchAll(/\b(\w+): '(\w+)'/g)]
      .map((method) => ({ handler: `${match[1]}.${method[1]}`, purpose: method[2], verdict: 'REFUSED_NO_NATIVE_PURPOSE_PROOF' })));
  return {
    schema: 'brightpath.flutter-release-calls.v1',
    surface_channel: { surface: 'NATIVE', channel: 'mobile-production' },
    activation: 'OWNER_SIGNED_ADR012_A2_REQUIRED; inventory is not release approval',
    operation_count: operations.length,
    catalogued_count: operations.filter((row) => row.catalogued).length,
    operations,
    native_step_up_unavailable: unavailable,
    transparent_adapter_sites: adapters,
  };
}

function feature(file) {
  const parts = file.split('/');
  return parts[3] === 'features' ? parts[4] : parts.slice(3, 5).join('/');
}

export function markdown(report) {
  return '# Flutter release calls\n\nGenerated by `node scripts/check-flutter-release-calls.mjs --write`.\n' +
    'This source census includes generated mobile operations actually referenced by Flutter and raw/delegated HTTP callers.\n' +
    'It is a candidate v1 native operation set, not an enabled profile or custody evidence. Merge/activation waits for the owner-signed ADR-012 A2 (INV-SEC-077).\n' +
    'Uncatalogued calls remain refused (503); this change adds no catalogue entry. Adapter sites are recorded in JSON.\n\n' +
    `Operations: ${report.operation_count}; catalogued: ${report.catalogued_count}; uncatalogued: ${report.operation_count - report.catalogued_count}.\n\n` +
    '| Screen/feature (source) | Operation | Binding | Catalogued? | Verdict |\n| --- | --- | --- | --- | --- |\n' +
    report.operations.map((row) => `| ${row.sources.map((s) => `${s.feature} (${s.file}:${s.line})`).join('<br>')} | ${row.sources.find((s) => s.operation)?.operation ?? row.operation} | ${row.binding} | ${row.catalogued ? 'yes' : 'no'} | ${row.verdict} |`).join('\n') +
    '\n\n## Step-up boundary\n\nThe four modelled business calls have no purpose-bound step-up. MfaPolicyGuard still requires the same live provider-session elevation (15 minutes) for MFA-gated principals over either channel. A JWT aal claim or biometric is not proof.\n' +
    'PurposeElevationGuard uses password + TOTP, purpose, session and BFF generation. There is no equivalent native purpose proof. The following mapped handlers remain refused over BEARER even if a profile names it; RecentReauthGuard handlers are also refused.\n\n' +
    report.native_step_up_unavailable.map((row) => `- ${row.handler}: ${row.purpose} — ${row.verdict}`).join('\n') + '\n';
}

export function main(args) {
  if (args.length !== 1 || !['--check', '--write'].includes(args[0])) throw new Error('usage: check-flutter-release-calls.mjs --check|--write');
  const report = census();
  for (const [extension, content] of [['json', JSON.stringify(report, null, 2) + '\n'], ['md', markdown(report)]]) {
    const path = join(ROOT, `${OUTPUT}.${extension}`);
    if (args[0] === '--write') { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); }
    else if (readFileSync(path, 'utf8') !== content) throw new Error(`Stale Flutter call census: ${relative(ROOT, path)}`);
  }
  console.log(`Flutter call census: ${report.operation_count} operations; ${report.catalogued_count} catalogued; ${report.operation_count - report.catalogued_count} uncatalogued (remain refused)`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
