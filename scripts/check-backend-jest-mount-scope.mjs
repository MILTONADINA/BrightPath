#!/usr/bin/env node
/**
 * INV-VERIFY-097 — a backend jest test must read only inside backend/.
 *
 * The canonical backend receipt (scripts/canonical-backend-verification.mjs)
 * mounts only backend/ at /app, so a spec that resolves
 * `join(__dirname, '../../..')` reads `/docs/...` in the container and fails
 * with ENOENT — or, when the read is `existsSync`-guarded, silently passes
 * vacuously (INV-VERIFY-010). PR #619 shipped the first instance
 * (`../supabase/migrations`), PR #621 the second
 * (`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`).
 *
 * This check resolves the paths a spec can compute from `__dirname`,
 * `process.cwd()` (jest's cwd is backend/), `path.join`, `path.resolve`,
 * string literals, templates and local `const` bindings, and fails when a
 * filesystem read — or a path constant anchored at the spec directory —
 * resolves above backend/. Both branches of `a ?? b` and `a || b` are
 * resolved: an env-first read whose fallback leaves the mount is still a
 * mount escape. Cross-tree agreement belongs in a *.repo-contract.test.ts run
 * by gate [84], or a node --test under scripts/cross-repo-contracts/ at gate
 * [83].
 *
 * Usage:
 *   node scripts/check-backend-jest-mount-scope.mjs [--repo <root>]
 *   node scripts/check-backend-jest-mount-scope.mjs --selftest
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FS_READ_CALLS = Object.freeze([
  'readFileSync',
  'readFile',
  'readdirSync',
  'readdir',
  'statSync',
  'stat',
  'lstatSync',
  'lstat',
  'existsSync',
  'openSync',
  'createReadStream',
  'readlinkSync',
  'realpathSync',
  'accessSync',
  'readJsonSync',
]);
// A vacuous walk must never pass: the backend corpus is far larger than this.
const MIN_SPEC_FILES = 400;

const argValue = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
};

export function specFiles(repoRoot) {
  const manifest = JSON.parse(
    readFileSync(join(repoRoot, 'backend', 'package.json'), 'utf8'),
  );
  const config = manifest.jest ?? {};
  const backendRoot = join(repoRoot, 'backend');
  const root = join(backendRoot, config.rootDir ?? 'src');
  const regex = new RegExp(config.testRegex ?? '.*\\.spec\\.ts$');
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        walk(full);
      } else if (regex.test(full)) {
        files.push(full);
      }
    }
  };
  walk(root);
  return { files: files.sort(), backendRoot };
}

function splitArgs(source) {
  const args = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (const ch of source) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }
    if ('([{'.includes(ch)) depth += 1;
    if (')]}'.includes(ch)) depth -= 1;
    if (ch === ',' && depth === 0) {
      args.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) args.push(current.trim());
  return args;
}

export function splitTopLevel(expr, operators) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }
    if ('([{'.includes(ch)) depth += 1;
    if (')]}'.includes(ch)) depth -= 1;
    const operator =
      depth === 0 ? operators.find((op) => expr.startsWith(op, i)) : undefined;
    if (operator) {
      parts.push(current);
      current = '';
      i += operator.length - 1;
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts;
}

function callArguments(text, openIndex) {
  let depth = 0;
  let quote = null;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '(') depth += 1;
    if (ch === ')') {
      depth -= 1;
      if (depth === 0) return splitArgs(text.slice(openIndex + 1, i));
    }
  }
  return null;
}

const LITERAL = /^(['"])([\s\S]*)\1$/;
const PATH_CALL = /^(?:(?:path|nodePath|p)\.)?(?:join|resolve)\(([\s\S]*)\)$/;

function makeResolver(filePath, backendRoot, bindings) {
  const fileDir = dirname(filePath);
  const resolveExpression = (raw, seen = new Set()) => {
    const expr = raw.trim().replace(/;$/, '').trim();
    if (!expr) return null;
    // a ?? b / a || b: every branch must stay inside the mount.
    const branches = splitTopLevel(expr, ['??', '||']);
    if (branches.length > 1) {
      const resolved = branches
        .map((branch) => resolveExpression(branch, seen))
        .filter((branch) => branch !== null);
      if (!resolved.length) return null;
      return {
        segs: resolved.flatMap((branch) => branch.segs),
        anchored: resolved.some((branch) => branch.anchored),
      };
    }
    const literal = LITERAL.exec(expr);
    if (literal) return { segs: [literal[2]], anchored: false };
    if (expr === '__dirname') return { segs: [fileDir], anchored: true };
    if (expr === 'process.cwd()' || expr === 'cwd()')
      return { segs: [backendRoot], anchored: true };
    if (/^[A-Za-z_$][\w$]*$/.test(expr)) {
      if (seen.has(expr) || !bindings.has(expr)) return null;
      const next = new Set(seen).add(expr);
      return resolveExpression(bindings.get(expr), next);
    }
    const template = /^`([\s\S]*)`$/.exec(expr);
    if (template) {
      const parts = template[1].split(/\$\{([\s\S]*?)\}/);
      const segs = [];
      let anchored = false;
      for (let i = 0; i < parts.length; i += 1) {
        if (i % 2 === 0) {
          if (parts[i]) segs.push(parts[i]);
          continue;
        }
        const inner = resolveExpression(parts[i], seen);
        if (inner === null) continue;
        anchored = anchored || inner.anchored;
        segs.push(...inner.segs);
      }
      return { segs, anchored };
    }
    const call = PATH_CALL.exec(expr);
    if (call) {
      const segs = [];
      let anchored = false;
      for (const argument of splitArgs(call[1])) {
        const resolved = resolveExpression(argument, seen);
        // An unresolvable argument keeps the prefix resolved so far.
        if (resolved === null) break;
        anchored = anchored || resolved.anchored;
        segs.push(...resolved.segs);
      }
      return segs.length ? { segs, anchored } : null;
    }
    return null;
  };
  return resolveExpression;
}

export function scanSource(source, filePath, backendRoot) {
  const bindings = new Map();
  const declarations =
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=;]+)?=\s*/g;
  for (const match of source.matchAll(declarations)) {
    const start = match.index + match[0].length;
    let depth = 0;
    let quote = null;
    let end = start;
    for (; end < source.length; end += 1) {
      const ch = source[end];
      if (quote) {
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        continue;
      }
      if ('([{'.includes(ch)) depth += 1;
      if (')]}'.includes(ch)) depth -= 1;
      if (ch === ';' && depth === 0) break;
    }
    bindings.set(match[1], source.slice(start, end));
  }

  const resolveExpression = makeResolver(filePath, backendRoot, bindings);
  const analyse = (expr) => {
    const resolved = resolveExpression(expr);
    if (resolved === null) return null;
    const segs = resolved.segs.filter((seg) => seg !== '');
    if (!segs.length) return null;
    let absolute = isAbsolute(segs[0]) ? segs[0] : join(backendRoot, segs[0]);
    for (const seg of segs.slice(1)) absolute = join(absolute, seg);
    const target = normalize(absolute);
    const rel = relative(backendRoot, target);
    return { target, rel, anchored: resolved.anchored };
  };
  const escapes = (expr) => {
    const result = analyse(expr);
    if (!result) return null;
    const outside =
      result.rel === '..' ||
      result.rel.startsWith('../') ||
      isAbsolute(result.rel);
    return { ...result, outside };
  };

  const findings = [];
  const seen = new Set();
  const report = (name, result, expression) => {
    const key = `${name}|${result.rel}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({
      name,
      rel: result.rel,
      expression: expression.replace(/\s+/g, ' ').trim(),
    });
  };
  // A path constant anchored at the spec directory that already points outside
  // backend/ is the same escape expressed once, so it is reported even when the
  // read itself happens inside a helper function.
  for (const [name, expression] of bindings) {
    const result = escapes(expression);
    if (result?.outside && result.anchored) report(`const ${name}`, result, expression);
  }
  for (const name of FS_READ_CALLS) {
    const pattern = new RegExp(`(?<![\\w$.])${name}\\s*\\(`, 'g');
    for (const match of source.matchAll(pattern)) {
      const args = callArguments(source, match.index + match[0].length - 1);
      if (!args?.length) continue;
      const result = escapes(args[0]);
      if (result?.outside) report(name, result, args[0]);
    }
  }
  return findings;
}

function run(repoRoot) {
  const { files, backendRoot } = specFiles(repoRoot);
  if (files.length < MIN_SPEC_FILES) {
    console.log(
      `FAIL: only ${files.length} backend specs matched (floor ${MIN_SPEC_FILES}) — a vacuous walk proves nothing`,
    );
    return 1;
  }
  const offenders = [];
  for (const file of files) {
    const findings = scanSource(readFileSync(file, 'utf8'), file, backendRoot);
    if (findings.length) offenders.push({ file: relative(repoRoot, file), findings });
  }
  if (offenders.length) {
    console.log(
      `FAIL: ${offenders.length} backend jest spec(s) read outside backend/, which the canonical mount does not carry (INV-VERIFY-097):`,
    );
    for (const offender of offenders) {
      for (const finding of offender.findings) {
        console.log(
          `  ${offender.file}: ${finding.name} -> ${finding.rel} (${finding.expression})`,
        );
      }
    }
    return 1;
  }
  console.log(
    `PASS: ${files.length} backend jest specs read only inside backend/ (INV-VERIFY-097)`,
  );
  return 0;
}

function selftest() {
  const scratch = join(SCRIPT_ROOT, '.mount-scope-selftest');
  rmSync(scratch, { recursive: true, force: true });
  const backendRoot = join(scratch, 'backend');
  // One level below src/, like backend/src/grades/<file>.spec.ts: three
  // parent steps from there reach the repo root, outside backend/.
  mkdirSync(join(backendRoot, 'src', 'deep'), { recursive: true });
  const cases = [
    {
      label: 'outside backend through a __dirname anchor',
      source:
        "import { readFileSync } from 'node:fs';\nimport { join } from 'node:path';\nconst REPO = join(__dirname, '../../..');\nreadFileSync(join(REPO, 'docs/product/x.csv'), 'utf8');\n",
      file: join(backendRoot, 'src', 'deep', 'outside.spec.ts'),
      // the REPO base constant and the read that uses it
      expect: 2,
    },
    {
      label: 'inside backend through prisma',
      source:
        "import { readFileSync } from 'node:fs';\nimport { resolve } from 'node:path';\nreadFileSync(resolve(__dirname, '../../prisma/schema.prisma'), 'utf8');\n",
      file: join(backendRoot, 'src', 'deep', 'inside.spec.ts'),
      expect: 0,
    },
    {
      label: 'env-first read whose fallback leaves the mount',
      source:
        "import { readFileSync } from 'node:fs';\nimport { resolve } from 'node:path';\nconst root = process.env.MIGRATIONS_DIR ?? resolve(__dirname, '../../../supabase/migrations');\nreadFileSync(resolve(root, 'x.sql'), 'utf8');\n",
      file: join(backendRoot, 'src', 'deep', 'fallback.spec.ts'),
      // the root constant (whose fallback leaves the mount) and the read
      expect: 2,
    },
    {
      label: 'jest cwd is backend/, so a process.cwd() read stays inside',
      source:
        "import { readFileSync } from 'node:fs';\nimport { join } from 'node:path';\nreadFileSync(join(process.cwd(), 'openapi.json'), 'utf8');\n",
      file: join(backendRoot, 'src', 'deep', 'cwd.spec.ts'),
      expect: 0,
    },
    {
      label: 'an HTTP route constant is not a filesystem path',
      source:
        "const ROUTE = '/api/v1/finance/fee-policy-drafts';\nexpect(ROUTE).toBe('/api/v1/finance/fee-policy-drafts');\n",
      file: join(backendRoot, 'src', 'deep', 'route.spec.ts'),
      expect: 0,
    },
  ];
  let failures = 0;
  for (const testCase of cases) {
    writeFileSync(testCase.file, testCase.source);
    const findings = scanSource(
      readFileSync(testCase.file, 'utf8'),
      testCase.file,
      backendRoot,
    );
    if (findings.length !== testCase.expect) {
      failures += 1;
      console.log(
        `FAIL: selftest "${testCase.label}" expected ${testCase.expect} finding(s), got ${findings.length}`,
      );
    }
  }
  rmSync(scratch, { recursive: true, force: true });
  if (failures) return 1;
  console.log(`PASS: ${cases.length} mount-scope selftest cases`);
  return 0;
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  if (process.argv.includes('--selftest')) {
    process.exit(selftest());
  }
  process.exit(run(resolve(argValue('--repo') ?? SCRIPT_ROOT)));
}
