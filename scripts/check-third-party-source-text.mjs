#!/usr/bin/env node
/**
 * INV-STRUCT-011: third-party source text MUST NOT enter the repository's
 * documents.
 *
 * BrightPath studies other products (Canvas LMS and the Canvas Android clients
 * are AGPL-3.0 / GPL-3.0) for BEHAVIOUR only. A study may cite a path and a
 * line number as evidence that a behaviour exists; it may not carry the source
 * statement, the grep output, the UI string or the fenced source block that sat
 * at that line. PR #343 shipped ten such lines inside "evidence" JSON blocks
 * while its description asserted that none existed, and no check could see it.
 *
 * Detection is deliberately shaped, not keyword-based, so it cannot be
 * satisfied by renaming an identifier and does not need a denylist that would
 * itself import the foreign vocabulary:
 *
 *   1. In EVERY tracked Markdown file: a grep-output line for a Ruby / ERB /
 *      Kotlin / Java / Swift / CoffeeScript source path, i.e. `path.rb:73:` or
 *      `path.kt:12:` followed by code. A bare `path.rb:73` (no trailing code)
 *      is the permitted evidence form.
 *   2. In EVERY tracked Markdown file: a fenced code block whose info string
 *      names one of those languages. BrightPath has no Ruby, Kotlin-authored or
 *      Java source of its own to document.
 *   3. In a THIRD-PARTY STUDY document (one that names a studied checkout or
 *      vendor), Ruby / Kotlin statement shapes: `def name(`, `def self.`,
 *      `class Name <`, `%w[`, `add_setting`, model macros such as
 *      `validates :x`, `fun name(`, `val x =`, `data class`, `companion object`,
 *      and an ALL_CAPS constant assigned a number or a double-quoted string
 *      (Ruby style; this repository's TypeScript uses single quotes). A
 *      grep-output prefix (`"71:  `) in front of the statement is also matched
 *      so a copied `grep -n` line cannot hide behind its line number.
 *
 * The scan refuses to pass over an empty or shrunken corpus (INV-VERIFY-002):
 * fewer than MIN_FILES tracked Markdown files is a failure, not a clean run.
 *
 * Usage:
 *   node scripts/check-third-party-source-text.mjs            # whole tracked tree
 *   node scripts/check-third-party-source-text.mjs --selftest # positive/negative fixtures
 *   node scripts/check-third-party-source-text.mjs --files a.md b.md   # explicit files, floor 1
 */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** The tracked Markdown corpus held 703 files when this floor was set. */
export const MIN_FILES = 200;

/** Files that describe the detector and may legitimately name its shapes. */
const SELF_PATHS = new Set([
  'scripts/check-third-party-source-text.mjs',
  'scripts/check-third-party-source-text.test.mjs',
]);

const FOREIGN_EXT = '(?:rb|erb|rake|kt|kts|java|swift|coffee)';
const GREP_PREFIX = String.raw`(?:^|["'\s(])\d+:\s+`;

/**
 * Canvas product names as whole tokens: `Canvas LMS`, `canvas-lms`,
 * `canvas-ios`, `canvas_android`. Plain English "canvas" (for example
 * "HTML canvas") and longer words that merely contain it do not match.
 */
const CANVAS_PRODUCT = String.raw`\bcanvas[ _-](?:lms|ios|android)\b`;

/** A document that studies a third-party codebase or vendor. */
export const THIRD_PARTY_MARKERS = new RegExp(
  `${CANVAS_PRODUCT}|canvas-lms|canvas-android|instructure|blackboard|anthology|moodle|openedx|open-?edx`,
  'i',
);

export const RULES = Object.freeze([
  {
    id: 'grep-output-foreign-path',
    scope: 'all',
    pattern: new RegExp(
      String.raw`[A-Za-z0-9_./-]+\.${FOREIGN_EXT}(?::\d+)?:\d+:\s*\S`,
    ),
  },
  {
    id: 'fenced-foreign-language-block',
    scope: 'all',
    pattern: /^\s*(?:```|~~~)\s*(?:ruby|rb|erb|kotlin|kt|kts|java|swift|coffee|coffeescript|haml)\b/i,
  },
  {
    id: 'ruby-definition',
    scope: 'third-party',
    pattern: new RegExp(
      String.raw`(?:^\s*"?|${GREP_PREFIX})(?:def|class|module)\s+[A-Za-z_][A-Za-z0-9_:.]*(?:[?!]|\s*<\s*\S|\s*\(|\s*$)|\bdef\s+self\.|\bdef\s+[a-z_][a-z0-9_]*[?!]?\s*\(`,
    ),
  },
  {
    id: 'ruby-literal-or-macro',
    scope: 'third-party',
    pattern:
      /%[wi]\[|\badd_setting\s|\battr_(?:accessor|reader|writer)\b|\b(?:validates?|has_many|has_one|belongs_to|scope|before_(?:save|create|validation|destroy)|after_(?:save|create|commit))\s+:[a-z_]+|\.each\s+do\b|\bdo\s*\|[^|\n]*\|/,
  },
  {
    id: 'kotlin-definition',
    scope: 'third-party',
    pattern: new RegExp(
      String.raw`(?:^\s*"?|${GREP_PREFIX})(?:(?:override|private|internal|public|protected|suspend|open|abstract|inline)\s+)*fun\s+[A-Za-z_]\w*\s*[(<]|(?:^\s*"?|${GREP_PREFIX})(?:(?:private|internal|public|protected|const|lateinit|override)\s+)*(?:val|var)\s+\w+\s*(?::|=)|\bdata class\s+[A-Z]\w*\s*\(|\bcompanion object\b|\bsealed (?:class|interface)\b|^\s*import (?:com\.instructure|android\.|androidx\.|kotlinx\.)`,
    ),
  },
  {
    id: 'ruby-style-constant',
    scope: 'third-party',
    pattern: new RegExp(
      String.raw`(?:^\s*"?|${GREP_PREFIX})[A-Z][A-Z0-9_]{2,}\s*=\s*(?:\d+|\\?"[^"\\]*\\?"|%[wi]\[)`,
    ),
  },
]);

/** Findings for one document's text: [{ line, rule, text }]. */
export function scanText(text, { thirdParty }) {
  const findings = [];
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const rule of RULES) {
      if (rule.scope === 'third-party' && !thirdParty) continue;
      if (rule.pattern.test(line)) {
        findings.push({ line: index + 1, rule: rule.id, text: line.trim() });
        break;
      }
    }
  }
  return findings;
}

export function isThirdPartyStudy(text) {
  return THIRD_PARTY_MARKERS.test(text);
}

export function scanDocument(path, text) {
  if (SELF_PATHS.has(path)) return [];
  return scanText(text, { thirdParty: isThirdPartyStudy(text) }).map((f) => ({
    path,
    ...f,
  }));
}

function trackedMarkdown() {
  const result = spawnSync('git', ['ls-files', '-z', '--', '*.md'], {
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`git ls-files failed: ${result.stderr}`);
  }
  return result.stdout
    .split('\0')
    .filter((path) => path && !path.includes('node_modules/'));
}

export function runScan(files, { floor }) {
  if (files.length < floor) {
    return {
      ok: false,
      scanned: files.length,
      findings: [],
      floorProblem: `scanned only ${files.length} Markdown files (floor ${floor}) — an empty corpus is not a clean corpus (INV-VERIFY-002)`,
    };
  }
  const findings = [];
  for (const path of files) {
    findings.push(...scanDocument(path, readFileSync(path, 'utf8')));
  }
  return { ok: findings.length === 0, scanned: files.length, findings, floorProblem: null };
}

/**
 * Fixtures are synthetic. None is a line from any studied product; they only
 * share the SHAPE the detector exists to catch.
 */
export const SELFTEST = Object.freeze([
  // positives, any document
  ['app/models/example.rb:12:  EXAMPLE_TITLE = "Example Title"', false, true],
  ['    "evidence_log_line": "config/example.rb:30:    scope(controller: \\"x/y\\")"', false, true],
  ['libs/example/Example.kt:44:    fun load(id: Long)', false, true],
  ['```ruby', false, true],
  // positives, third-party study document only
  ['def self.max_size', true, true],
  ['"71:  RETIRE_LIMIT = 1"', true, true],
  ['400:  add_setting :enable_example, boolean: true, default: false', true, true],
  ['EXAMPLE_TYPES = %w[', true, true],
  ['    override fun onCreate(savedInstanceState: Bundle?) {', true, true],
  ['data class Example(val id: Long)', true, true],
  ['def reserve_for(participant, user, options = {})', true, true],
  ['class ExampleBatch < ActiveRecord::Base', true, true],
  // negatives: permitted evidence forms and BrightPath's own code
  ['app/models/example.rb:160', false, false],
  ['(`app/models/example.rb:160-166`)', true, false],
  ['Evidence: Canvas `app/models/example.rb:31–54,130–145`.', true, false],
  ['backend/src/x.ts:24:export const ACTIVE_STATUSES = [\'active\'] as const;', true, false],
  ['  TERMS_OF_SERVICE = \'terms_of_service\',', true, false],
  ['94:            client_message_id: dto.clientMessageId || null,', true, false],
  ['    publish_at: new Date(),', true, false],
  ['def self.max_size', false, false],
  ['Every field/data class records purpose and lawful basis', true, false],
  ['```json', true, false],
  ['- Proposed `AttemptDraft(attempt_number, body, base_version)`', true, false],
]);

export function selftest() {
  const failures = [];
  for (const [line, thirdParty, expected] of SELFTEST) {
    const hit = scanText(line, { thirdParty }).length > 0;
    if (hit !== expected) {
      failures.push(`expected ${expected ? 'a hit' : 'no hit'} (${thirdParty ? 'third-party' : 'any'} doc): ${line}`);
    }
  }
  if (!isThirdPartyStudy('Paths are relative to ../BrightPath-runtime/ext/canvas-lms')) {
    failures.push('a document naming a studied checkout must classify as third-party');
  }
  if (isThirdPartyStudy('# BrightPath grading spec\nOnly our own code here.')) {
    failures.push('an ordinary BrightPath document must not classify as third-party');
  }
  // Canvas product names (no Instructure mention) must classify a study as
  // third-party, so its Ruby statements are flagged: the reproduction of the
  // PR #390 finding must yield findings.
  const canvasStudy = [
    '# Study of Canvas LMS',
    '',
    '```text',
    'def reserve_for(participant)',
    '  EXAMPLE_LIMIT = 1',
    'end',
    '```',
  ].join('\n');
  if (!isThirdPartyStudy(canvasStudy)) {
    failures.push('a Canvas LMS study with no Instructure mention must classify as third-party');
  }
  if (scanDocument('docs/product/canvas-study.md', canvasStudy).length === 0) {
    failures.push('a Canvas LMS study with Ruby statements must yield findings');
  }
  // Plain English "canvas" and longer words containing it are not markers.
  const plainCanvas = 'Draw the chart on an HTML canvas with canvas.getContext("2d").\nSee docs/product/canvas-parity/notes.md.';
  if (isThirdPartyStudy(plainCanvas)) {
    failures.push('plain English "canvas" must not classify a document as third-party');
  }
  return failures;
}

function main(argv) {
  if (argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      console.error('FAIL: third-party source-text detector selftest');
      for (const failure of failures) console.error(`  ${failure}`);
      return 1;
    }
    console.log(`PASS: third-party source-text detector selftest (${SELFTEST.length} fixtures)`);
    return 0;
  }
  const filesFlag = argv.indexOf('--files');
  const explicit = filesFlag >= 0 ? argv.slice(filesFlag + 1) : null;
  const files = explicit ?? trackedMarkdown();
  const result = runScan(files, { floor: explicit ? 1 : MIN_FILES });
  if (result.floorProblem) {
    console.error(`FAIL: ${result.floorProblem}`);
    return 1;
  }
  if (!result.ok) {
    console.error(
      `FAIL: ${result.findings.length} line(s) of third-party source text in ${result.scanned} Markdown files (INV-STRUCT-011). Keep the path:line citation; remove the statement.`,
    );
    for (const f of result.findings) {
      console.error(`  ${f.path}:${f.line} [${f.rule}] ${f.text.slice(0, 120)}`);
    }
    return 1;
  }
  console.log(
    `PASS: no third-party source text in ${result.scanned} tracked Markdown files (floor ${MIN_FILES})`,
  );
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main(process.argv.slice(2)));
}
