#!/usr/bin/env node
/**
 * INV-STRUCT-011: third-party source text MUST NOT enter the repository's
 * documents.
 *
 * BrightPath requirements describe its own behaviour; external studies stay
 * outside the product tree. A review may cite a synthetic path and a
 * line number as evidence that a behaviour exists; it may not carry the source
 * statement, the grep output, the UI string or the fenced source block that sat
 * at that line. PR #343 shipped ten such lines inside "evidence" JSON blocks
 * while its description asserted that none existed, and no check could see it.
 *
 * Source detection is deliberately shaped, so renaming cannot hide copied
 * expression. Reference names are separately detected by hashing lower-cased
 * whole tokens, without retaining readable external vocabulary:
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
 *   node scripts/check-third-party-source-text.mjs --audit-names # case-insensitive tracked name census
 *   node scripts/check-third-party-source-text.mjs --files a.md b.md   # explicit files, floor 1
 */
import { lstatSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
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

/** SHA-256 of lower-cased whole reference-product/vendor tokens. */
export const REFERENCE_HASHES = Object.freeze([
  'a457e8f04aa796dc50770f109d184aaa9b389b8429eda73d49bd7dfdb199aa9c',
  '4ab3276e172a1a5e137070c256aa4aea60c2be93a41dba3870c7f38817872323',
  '092c82db8742074d745a276e47d49227e3c046e71a6bdcd559c52ba79c505ae4',
  'a89821a6490f81fe97a562e94b5c11078169ce602b2419dcb21500a461271749',
  '00c764f20f35309838fbfac55b89df00a40b3168dce112234c5a02a895cfc671',
  '8a05beb6d44452e5602756a95efbec00465bc3884d86e53dd5194b1c319e18a5',
  '36afd15faa2d18332a87daddcafa4ac49379b002f61f4c308f340e7619bc0963',
  'b8ccbe4566c6cdacd21dec69c2f0327632185ee7ef113979081972a033a17c8f',
  '2c6a093063d428d7a214da66a501228296c037daed5d1f4e8b792c68cc0644f4',
]);

export const hashToken = (token) => createHash('sha256').update(token.toLowerCase()).digest('hex');

// Exact occurrence contexts, never file-wide or line-wide exemptions. A
// product-sense occurrence beside a drawing-surface occurrence still fails.
function drawingUse(line, start, end, path) {
  const before = line.slice(0, start);
  const after = line.slice(end);
  if (/^[ _-]+(?:lms|ios|android|parity)\b/i.test(after)) return false;
  if (/\b(?:HTML|headless)\s+$/i.test(before)) return true;
  if (/^\s*`getContext\(\)`/.test(after)) return true;
  if (/^\.(?:getContext|width|height|toBlob)\b/.test(after)) return true;
  if (/\bconst\s+$/.test(before) && /^\s*=\s*document\.createElement\(/.test(after)) return true;
  if (/Could not get\s+$/.test(before) && /^ context['"]/.test(after)) return true;
  if (
    /(?:querySelector(?:All)?|createElement)\(\s*(['"])[^'"\n]*$/.test(before) &&
    /^[,'" ]/.test(after)
  )
    return true;
  if (/<\((?:\?:)?$/.test(before) && /^\|svg\|/.test(after)) return true;
  if (
    /stackblur-$/.test(before) &&
    /^(?:["'@:/.-]|$)/.test(after) &&
    /(?:pnpm-lock\.yaml|package-lock\.json)$/.test(path)
  )
    return true;
  if (/non-MUI element \($/.test(before) && /^, svg,/.test(after)) return true;
  // the test DOM message about its optional drawing package (quoted in evidence logs)
  if (/without installing the\s+$/.test(before) && /^ npm package\b/.test(after)) return true;
  return (
    /(?:^|\/)(?:pnpm-lock\.yaml|package-lock\.json)$/.test(path) &&
    /^\s*(?:"?(?:node_modules\/)?stackblur-)?"?$/.test(before) &&
    /^(?:["@:]|\s*$)/.test(after)
  );
}

/** Hash every whole token, including path and identifier components. */
export function scanNames(path, text, hashes = REFERENCE_HASHES, allowInnocent = true) {
  const denied = new Set(hashes);
  const findings = [];
  for (const [index, line] of text.split('\n').entries()) {
    for (const match of line.matchAll(/[\p{L}\p{N}]+/gu)) {
      const digest = hashToken(match[0]);
      if (!denied.has(digest)) continue;
      if (
        allowInnocent &&
        digest === REFERENCE_HASHES[0] &&
        drawingUse(line, match.index, match.index + match[0].length, path)
      )
        continue;
      findings.push({ line: index + 1, rule: 'reference-product-name', text: line.trim() });
    }
  }
  return findings;
}

/** Generic markers also recognise synthetic or previously unknown studies. */
const STUDY_HEADING = /^\s*#{1,6}\s+(?:Study of|Third-party study|External reference study)\b/im;

export const RULES = Object.freeze([
  {
    id: 'grep-output-foreign-path',
    scope: 'all',
    pattern: new RegExp(String.raw`[A-Za-z0-9_./-]+\.${FOREIGN_EXT}(?::\d+)?:\d+:\s*\S`),
  },
  {
    id: 'fenced-foreign-language-block',
    scope: 'all',
    pattern:
      /^\s*(?:```|~~~)\s*(?:ruby|rb|erb|kotlin|kt|kts|java|swift|coffee|coffeescript|haml)\b/i,
  },
  {
    id: 'ruby-definition',
    scope: 'third-party',
    pattern: new RegExp(
      String.raw`(?:^\s*"?|${GREP_PREFIX})(?:def|class|module)\s+[A-Za-z_][A-Za-z0-9_:.]*(?:[?!]|\s*<\s*\S|\s*\(|\s*$)|\bdef\s+self\.|\bdef\s+[a-z_][a-z0-9_]*[?!]?\s*\(`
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
      String.raw`(?:^\s*"?|${GREP_PREFIX})(?:(?:override|private|internal|public|protected|suspend|open|abstract|inline)\s+)*fun\s+[A-Za-z_]\w*\s*[(<]|(?:^\s*"?|${GREP_PREFIX})(?:(?:private|internal|public|protected|const|lateinit|override)\s+)*(?:val|var)\s+\w+\s*(?::|=)|\bdata class\s+[A-Z]\w*\s*\(|\bcompanion object\b|\bsealed (?:class|interface)\b|^\s*import (?:com\.[a-z]+\b|android\.|androidx\.|kotlinx\.)`
    ),
  },
  {
    id: 'ruby-style-constant',
    scope: 'third-party',
    pattern: new RegExp(
      String.raw`(?:^\s*"?|${GREP_PREFIX})[A-Z][A-Z0-9_]{2,}\s*=\s*(?:\d+|\\?"[^"\\]*\\?"|%[wi]\[)`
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

export function isThirdPartyStudy(text, hashes = REFERENCE_HASHES) {
  return STUDY_HEADING.test(text) || scanNames('', text, hashes).length > 0;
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
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(`git ls-files failed: ${result.stderr}`);
  }
  return result.stdout.split('\0').filter((path) => path && !path.includes('node_modules/'));
}

function trackedFiles() {
  const result = spawnSync('git', ['ls-files', '-z'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`git ls-files failed: ${result.stderr}`);
  return result.stdout.split('\0').filter(Boolean);
}

export function scanReferenceFile(path, text) {
  return [
    ...scanNames('', path, REFERENCE_HASHES, false).map((f) => ({
      ...f,
      rule: 'reference-product-path',
    })),
    ...scanNames(path, text),
  ].map((f) => ({ path, ...f }));
}

export function runReferenceScan(files, { audit = false } = {}) {
  const findings = [];
  let uses = 0;
  for (const path of files) {
    // Check symlink text, never follow a worker-facing link outside the tree.
    const bytes = lstatSync(path).isSymbolicLink()
      ? Buffer.from(readlinkSync(path))
      : readFileSync(path);
    const text = bytes.includes(0) ? '' : bytes.toString('utf8');
    findings.push(...scanReferenceFile(path, text));
    if (audit) {
      for (const use of scanNames(path, text, REFERENCE_HASHES, false)) {
        const innocent = scanNames(path, use.text).length === 0;
        console.log(
          `REFERENCE USE: ${path}:${use.line} [${innocent ? 'drawing/dependency sense' : 'PRODUCT REFERENCE'}]`
        );
        uses += 1;
      }
    }
  }
  if (audit)
    console.log(
      `REFERENCE AUDIT: ${files.length} tracked paths; ${uses} case-insensitive whole-token uses; ${findings.length} product references`
    );
  return findings;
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
    const text = readFileSync(path, 'utf8');
    findings.push(...scanDocument(path, text));
    if (STUDY_HEADING.test(text))
      findings.push({
        path,
        line: 1,
        rule: 'external-study-document',
        text: 'External studies stay outside the product tree.',
      });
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
  ['Evidence: `app/models/example.rb:31–54,130–145`.', true, false],
  ["backend/src/x.ts:24:export const ACTIVE_STATUSES = ['active'] as const;", true, false],
  ["  TERMS_OF_SERVICE = 'terms_of_service',", true, false],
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
      failures.push(
        `expected ${expected ? 'a hit' : 'no hit'} (${thirdParty ? 'third-party' : 'any'} doc): ${line}`
      );
    }
  }
  if (!isThirdPartyStudy('# Third-party study of FableLearn')) {
    failures.push('a document naming a studied checkout must classify as third-party');
  }
  if (isThirdPartyStudy('# BrightPath grading spec\nOnly our own code here.')) {
    failures.push('an ordinary BrightPath document must not classify as third-party');
  }
  // Synthetic study: no vendor mention is needed to reject source shapes.
  const study = [
    '# Study of FableLearn LMS',
    '',
    '```text',
    'def reserve_for(participant)',
    '  EXAMPLE_LIMIT = 1',
    'end',
    '```',
  ].join('\n');
  if (!isThirdPartyStudy(study)) {
    failures.push('a synthetic study must classify as third-party');
  }
  if (scanDocument('docs/product/study.md', study).length === 0) {
    failures.push('a synthetic study with Ruby statements must yield findings');
  }
  const drawing = 'Draw the chart on an HTML canvas with canvas.getContext("2d").';
  const domMessage = "Not implemented: HTMLCanvasElement's getContext() method: without installing the canvas npm package";
  if (scanNames('docs/evidence/example.md', domMessage).length !== 0) {
    failures.push('the test DOM message about its optional drawing package must stay allowed');
  }
  if (isThirdPartyStudy(drawing)) {
    failures.push('a drawing surface must not classify a document as third-party');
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
  result.findings.push(
    ...runReferenceScan(explicit ?? trackedFiles(), { audit: argv.includes('--audit-names') })
  );
  result.ok = result.findings.length === 0;
  if (result.floorProblem) {
    console.error(`FAIL: ${result.floorProblem}`);
    return 1;
  }
  if (!result.ok) {
    console.error(
      `FAIL: ${result.findings.length} third-party source text, study or reference-name finding(s) in ${result.scanned} Markdown files (INV-STRUCT-011). Remove external expression and references.`
    );
    for (const f of result.findings) {
      console.error(`  ${f.path}:${f.line} [${f.rule}] ${f.text.slice(0, 120)}`);
    }
    return 1;
  }
  console.log(
    `PASS: no third-party source text in ${result.scanned} tracked Markdown files (floor ${MIN_FILES}); no reference names in tracked text or paths`
  );
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exit(main(process.argv.slice(2)));
}
