#!/usr/bin/env node
// INV-VERIFY-222: every repository path that the contributor instruction files (CLAUDE.md, AGENTS.md) cite
// must exist as a TRACKED path. Found 2026-12-17: CLAUDE.md on main still told every agent to run
// scripts/masterpiece/engineering_graph.py and read docs/architecture/ENGINEERING_GRAPH.md, both removed
// by a6140d9e68; nothing checked that an instruction's file still exists.
//
// What counts as a cited path (closed rules; anything else is prose):
//   - in a `code span` holding spaces (a command), each argument rooted at a tracked top-level entry;
//   - a Markdown link target that is not a URL or an anchor: resolved against the citing file's folder;
//   - a `code span` whose first segment is a tracked top-level entry (docs/..., scripts/..., .claude/...);
//   - a `code span` with a folder but another first segment (common/testing/x.ts): some tracked path must
//     end with it (it names a path inside a package);
//   - a `code span` that is a bare file name with an extension: some tracked file must have that name.
// Spans with glob, call or placeholder characters (* { } < > $ ( )), package names (@scope/x), URLs,
// absolute or route paths (/api), branch namespaces and leading-dash suffixes (-helper.ts) are not
// repository paths. Reviewed exceptions carry reasons;
// an exception that no longer matches a citation fails, so the list cannot go stale.
//
// usage: node scripts/check-instruction-paths.mjs [--root DIR]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const INSTRUCTION_FILES = ['CLAUDE.md', 'AGENTS.md'];
export const EXCEPTIONS = new Map([
  ['backend/.env', 'git-ignored local secret file; cited only to say the verification runner masks it'],
  ['MILTONADINA/BrightPath', 'the GitHub repository slug, not a path'],
  ['YYYYMMDDHHMMSS_description.sql', 'the migration file-name format, not a file'],
]);

const NOT_A_PATH = /[*{}<>$\s|()]|^[@/-]|^[a-z][a-z0-9+.-]*:/i;
const FILE_NAME = /^[\w.][\w.-]*\.(md|mjs|cjs|js|ts|tsx|sh|py|json|ya?ml|toml|sql|dart|csv)$/;

/** The cited paths of one instruction file: { kind: 'link'|'root'|'suffix'|'name', path, line }. */
export function citations(text, file, topLevel) {
  const out = [];
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1].replace(/#.*$/, '');
      if (!target || NOT_A_PATH.test(target)) continue;
      out.push({ kind: 'link', path: normalize(join(dirname(file), target)).replace(/\/$/, ''), line: i + 1 });
    }
    for (const m of line.matchAll(/`([^`]+)`/g)) {
      const span = m[1].replace(/\/$/, '');
      if (/\s/.test(span)) {
        // A command span (`node scripts/x.mjs run`): each argument rooted at a tracked top-level entry.
        for (const token of span.split(/\s+/).map((x) => x.replace(/[/;,]$/, ''))) {
          if (token.includes('/') && !NOT_A_PATH.test(token) && !token.includes('..') && topLevel.has(token.split('/')[0])) {
            out.push({ kind: 'root', path: token, line: i + 1 });
          }
        }
        continue;
      }
      if (!span || NOT_A_PATH.test(span) || span.includes('..')) continue;
      if (span.includes('/')) out.push({ kind: topLevel.has(span.split('/')[0]) ? 'root' : 'suffix', path: span, line: i + 1 });
      else if (FILE_NAME.test(span)) out.push({ kind: 'name', path: span, line: i + 1 });
    }
  });
  return out;
}

/** Whether one citation resolves against the tracked file list. */
export function resolves(c, tracked) {
  if (c.kind === 'name') return tracked.some((f) => f === c.path || f.endsWith('/' + c.path));
  if (c.kind === 'suffix') return tracked.some((f) => f.endsWith('/' + c.path) || f.includes('/' + c.path + '/'));
  return tracked.some((f) => f === c.path || f.startsWith(c.path + '/'));
}

export function trackedFiles(root) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
}

/** { missing: [...], staleExceptions: [...], checked } for the instruction files under root. */
export function check(root = ROOT, tracked = trackedFiles(root), files = INSTRUCTION_FILES, exceptions = EXCEPTIONS) {
  const topLevel = new Set(tracked.map((f) => f.split('/')[0]));
  const missing = [];
  const used = new Set();
  let checked = 0;
  for (const file of files) {
    for (const c of citations(readFileSync(join(root, file), 'utf8'), file, topLevel)) {
      if (exceptions.has(c.path)) { used.add(c.path); continue; }
      checked++;
      if (!resolves(c, tracked)) missing.push(`${file}:${c.line}: ${c.path} (${c.kind}) is not a tracked path`);
    }
  }
  const staleExceptions = [...exceptions.keys()].filter((p) => !used.has(p)).map((p) => `exception ${p} matches no citation; remove it`);
  return { missing, staleExceptions, checked };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--root');
  const root = i < 0 ? ROOT : resolve(process.argv[i + 1]);
  const { missing, staleExceptions, checked } = check(root);
  for (const line of [...missing, ...staleExceptions]) console.log(`FAIL ${line}`);
  console.log(`instruction-paths: ${checked} cited paths checked in ${INSTRUCTION_FILES.join(', ')}, ${missing.length + staleExceptions.length} failures`);
  process.exitCode = missing.length || staleExceptions.length ? 1 : 0;
}
