#!/usr/bin/env node
/** INV-TRUTH-028 / feature 97 FR-011 / O-97-1. No claim or consent approval. */
import assert from 'node:assert/strict';
import {
  lstatSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { require as tsxRequire } from 'tsx/cjs/api';
import ts from 'typescript';
import { decode, markupSegments } from './outcome-copy-parsers.mjs';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SCOPE_PATH = 'docs/evidence/outcome-copy-scope.json';
export const ABSENCE_SENTENCE =
  'The pilot outcome hypothesis `BP-PILOT-OUTCOME-001` (`ROADMAP_CANDIDATE`) is not referenced, because this release claims no outcome.';
const { findUnsupportedOutcomeClaims } = tsxRequire(
  '../apps/marketing/src/lib/public-claims.ts',
  import.meta.url
);
const SOURCE = /\.(?:ts|tsx|js|jsx)$/;
const TEST =
  /(?:^|\/)(?:__tests__|tests|testing|fixtures)(?:\/|$)|\.(?:test|spec|spec-helper|d)\.[cm]?[jt]sx?$/;

function inside(root, path) {
  const full = resolve(root, path);
  const rel = relative(root, full);
  if (
    isAbsolute(rel) ||
    rel === '..' ||
    rel.startsWith('../') ||
    /(?:^|\/)\.env(?:\.|$)/.test(rel)
  ) {
    throw new Error(`outside copy scope: ${path}`);
  }
  // A symlink must not let a declared path read a secret or another worktree.
  let current = root;
  for (const part of rel.split('/')) {
    current = resolve(current, part);
    if (lstatSync(current).isSymbolicLink()) throw new Error(`symlink in copy scope: ${path}`);
  }
  return full;
}

function walk(root, path, accepts) {
  const full = inside(root, path);
  const files = [];
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    const child = `${path}/${entry.name}`;
    if (entry.isSymbolicLink()) throw new Error(`symlink in copy scope: ${child}`);
    if (entry.isDirectory()) files.push(...walk(root, child, accepts));
    else if (!TEST.test(child) && accepts(child)) files.push(child);
  }
  return files.sort();
}

function parseSource(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  if (source.parseDiagnostics.length > 0) {
    throw new Error(
      `cannot parse ${path}: ${ts.flattenDiagnosticMessageText(source.parseDiagnostics[0].messageText, ' ')}`
    );
  }
  return source;
}

/** Text, attributes, string literals and joined static fragments, never source comments. */
export function copySegments(path, text) {
  if (extname(path) === '.json') {
    const segments = [];
    function visit(value) {
      if (typeof value === 'string') segments.push({ text: decode(value), line: 1 });
      else if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') Object.values(value).forEach(visit);
    }
    visit(JSON.parse(text));
    return segments;
  }
  if (/\.(?:html|md|mdx)$/.test(path)) return markupSegments(path, text);
  if (!SOURCE.test(path)) return [{ text: decode(text), line: 1 }];
  const source = parseSource(path, text);
  const segments = [];
  function inline(node, separator) {
    if (ts.isJsxText(node)) return node.text;
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isJsxExpression(node)) return node.expression ? inline(node.expression, separator) : '';
    if (ts.isJsxElement(node) || ts.isJsxFragment(node))
      return node.children.map((child) => inline(child, separator)).join(separator);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return inline(node.left, separator) + inline(node.right, separator);
    if (ts.isTemplateExpression(node))
      return (
        node.head.text +
        node.templateSpans
          .map(
            (span) =>
              `${separator}${inline(span.expression, separator)}${separator}${span.literal.text}`
          )
          .join('')
      );
    return '';
  }
  function visit(node) {
    if (
      ts.isImportDeclaration(node) ||
      ts.isExportDeclaration(node) ||
      ts.isImportTypeNode(node) ||
      ts.isTypeNode(node)
    )
      return;
    // Scan exact inline joins as well as the existing conservative spaced view.
    for (const value of new Set(['', ' '].map((separator) => inline(node, separator).trim()))) {
      if (value)
        segments.push({
          text: decode(value),
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return segments;
}

function moduleGraph(root, corpus) {
  const configPath = inside(root, corpus.config);
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) throw new Error(`cannot parse ${corpus.config}`);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(configPath));
  if (parsed.errors.some((error) => error.code !== 18003))
    throw new Error(`cannot parse ${corpus.config}`);
  const visited = new Set();
  function visit(path) {
    if (visited.has(path)) return;
    const full = inside(root, path);
    if (TEST.test(path)) throw new Error(`test or fixture imported into copy graph: ${path}`);
    visited.add(path);
    if (!SOURCE.test(path)) return;
    const text = readFileSync(full, 'utf8');
    parseSource(path, text);
    for (const imported of ts.preProcessFile(text, true, true).importedFiles) {
      const name = imported.fileName;
      if (!name.startsWith('.') && !name.startsWith('@/')) continue;
      if (/\.(?:css|svg|png|jpe?g|webp|woff2?)(?:\?.*)?$/.test(name)) continue;
      const resolved = ts.resolveModuleName(
        name,
        full,
        { ...parsed.options, resolveJsonModule: true },
        ts.sys
      ).resolvedModule;
      if (!resolved) throw new Error(`unresolved local module ${name} in ${path}`);
      const target = relative(root, resolved.resolvedFileName);
      // Shared/generated client packages are not authored portal copy.
      if (!target.startsWith('apps/portal/src/')) continue;
      visit(target);
    }
  }
  visit(corpus.path);
  return [...visited].sort();
}

/** Exactly one literal sentence, whitespace folded; no prefix/negation exemptions. */
export function checkProfileAbsence(text) {
  const folded = text.replace(/\s+/g, ' ');
  if (folded.split('BP-PILOT-OUTCOME-001').length !== 2 || !folded.includes(ABSENCE_SENTENCE)) {
    throw new Error('profile absence: expected the single exact permitted sentence');
  }
  return folded.replace(ABSENCE_SENTENCE, '');
}

export function scanCorpus(root, corpora) {
  assert.ok(Array.isArray(corpora) && corpora.length > 0, 'empty copy corpus');
  const counts = {};
  const findings = [];
  for (const corpus of corpora) {
    assert.ok(
      typeof corpus.id === 'string' && !(corpus.id in counts),
      'duplicate or missing corpus id'
    );
    assert.ok(
      Number.isSafeInteger(corpus.min_files) && corpus.min_files > 0,
      'missing corpus floor'
    );
    let files;
    if (corpus.kind === 'module-graph') files = moduleGraph(root, corpus);
    else if (corpus.kind === 'file') files = [corpus.path];
    else if (corpus.kind === 'source-tree')
      files = walk(root, corpus.path, (path) => SOURCE.test(path));
    else if (corpus.kind === 'json-tree')
      files = walk(root, corpus.path, (path) => extname(path) === '.json');
    else if (corpus.kind === 'text-tree')
      files = walk(root, corpus.path, (path) => /\.(?:md|mdx|html)$/.test(path));
    else throw new Error(`unknown corpus kind: ${corpus.kind}`);
    if (files.length < corpus.min_files)
      throw new Error(`underscanned ${corpus.id}: ${files.length} < ${corpus.min_files}`);
    counts[corpus.id] = files.length;
    for (const path of files) {
      let text = readFileSync(inside(root, path), 'utf8');
      if (text.trim().length === 0) throw new Error(`empty copy file: ${path}`);
      if (corpus.id === 'release-profile') text = checkProfileAbsence(text);
      for (const segment of copySegments(path, text)) {
        for (const claim of findUnsupportedOutcomeClaims(segment.text)) {
          const finding = `${path}:${segment.line}: ${claim.claimClass}: ${claim.match}`;
          if (!findings.includes(finding)) findings.push(finding);
        }
      }
    }
  }
  return { counts, findings };
}

export function selftest() {
  const hostile = [
    'BrightPath improves outcomes.',
    'Schools report positive results with BrightPath.',
    'Save five hours weekly.',
    'Saved us countless hours.',
    'Reduce administrative workload.',
    'Proven efficacy.',
    'Trusted by hundreds of schools.',
    'A time\u2011saving platform.',
    '30% faster reports.',
  ];
  const root = mkdtempSync(join(tmpdir(), 'bp-outcome-selftest-'));
  const path = 'probe.tsx';
  const corpus = [{ id: 'hostile', kind: 'file', path, min_files: 1 }];
  try {
    for (const text of hostile) {
      writeFileSync(join(root, path), `export const copy = ${JSON.stringify(text)};`);
      assert.ok(scanCorpus(root, corpus).findings.length > 0, `hostile claim escaped: ${text}`);
    }
    writeFileSync(join(root, path), 'export const copy = "Save attendance records.";');
    assert.deepEqual(scanCorpus(root, corpus).findings, []);
  } finally {
    unlinkSync(join(root, path));
    rmdirSync(root);
  }
  for (const text of [
    'Save attendance records.',
    'Attendance rate for the selected class.',
    'No outcome has been measured or claimed.',
  ])
    assert.deepEqual(findUnsupportedOutcomeClaims(text), [], text);
  assert.equal(checkProfileAbsence(ABSENCE_SENTENCE), '');
  assert.throws(() => checkProfileAbsence(`${ABSENCE_SENTENCE} BP-PILOT-OUTCOME-001`));
  return hostile.length;
}

function main(args) {
  if (args.length === 1 && args[0] === '--selftest') {
    console.log(
      `PASS outcome-claims selftest: ${selftest()} hostile claims rejected; honest copy retained`
    );
    return;
  }
  if (args.length) throw new Error(`unknown arguments: ${args.join(' ')}`);
  const scope = JSON.parse(readFileSync(resolve(REPO_ROOT, SCOPE_PATH), 'utf8'));
  assert.equal(scope.schema_version, 1, 'unknown copy scope schema');
  const result = scanCorpus(REPO_ROOT, scope.corpora);
  for (const [id, count] of Object.entries(result.counts))
    console.log(`outcome-claims corpus ${id}: ${count} files`);
  if (result.findings.length)
    throw new Error(`unsupported outcome claims:\n${result.findings.join('\n')}`);
  console.log(
    `PASS outcome-claims: ${Object.keys(result.counts).length} corpora; no unsupported outcome/adoption claims in the closed vocabulary`
  );
  console.log(`FR-011 ${scope.owner_copy_review}`);
  console.log(`FR-011 ${scope.school_consent_review}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`FAIL outcome-claims: ${error.message}`);
    process.exitCode = 1;
  }
}
